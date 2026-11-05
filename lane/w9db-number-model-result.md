# w9db-number-model: a signed zero and an integer past 2^53 read as Node reads them

Lane `w9db-number-model`, branch `lane/w9db-number-model`, from the shared head cc324c1c28.

## 1. The census (before any change)

### Known findings (`langs/ts/conformance/known-findings.json` at cc324c1c28)

| cause | entries | units | pairs |
|---|---|---|---|
| signed zero: Node -0, the model 0 | 87 | 87 | 42 |
| an integer past 2^53: the model is exact, Node rounds to binary64 | 3 | 3 | 2 (operands_arguments first, second; held_callee_args inc) |

### The last full run (`/root/runs/int3-conf/model.json`: 729 executable units, 98 disagree, 387 (input, side) rows, 4 causes)

| cause | rows | share of rows | units | share of disagreeing units |
|---|---|---|---|---|
| value | 222 | 57.4% | 10 | 10.2% |
| signed zero: Node -0, the model 0 | 160 | 41.3% | 84 | 85.7% |
| an integer past 2^53: the model is exact, Node rounds to binary64 | 4 | 1.0% | 3 | 3.1% |
| aliased arguments: one object at two places of the input | 1 | 0.3% | 1 | 1.0% |
| **the two classes together** | **164 of 387 (42.4%)** | | **87 of 98 (88.8%)** | |

Every signed-zero row is a -0 lane B drew, handed through unchanged (a parameter returned, a field kept, an element
passed on), and read back by the model as 0: the bridge entered -0 as the model's one zero
(`bridge.mjs into`: `big(BigInt(v))`, "-0 is the model's one zero"). The three past-2^53 units are exact sums
`a + b` at a = 1e9, b = 2^53 - 1 that two translator paths left exact:
- operands_arguments: `arguments[0] + b`. The faithful reading (translate/faithful.mjs) types `arguments[0]` as the
  checker's `any`, so it does not rewrite the sum; the translator reads `arguments[0]` as the parameter `a`, a number,
  and emits the exact `a + b`.
- held_callee_args inc: `v + by` in a callee read a second time at Any for a held argument. The faithful text
  `Math.__lean_add(v, by)` refuses the held `v` in its number slot (type-assertion), so the whole file falls back to
  the exact text. In the last run 3 files (31 units) fell back for this one reason: held_callee_args (both sides) and
  type_assertions parent (25 units).

### The wide hard set: deep-boundary and numeric-conversion (`hard-all-f2ddb887d4-daa34681e63c-1/ledger/ledger.md`)

The ledger holds 12 ids of each kind (24, not 20), 2 hits each. `hard-all-cc324c1c28-dac7578e2a57-1` has no ledger
yet (mutants.txt, pid, set.txt only).

| id | kind | the mutation | ledger cause |
|---|---|---|---|
| Checkmate#3185~h3 | deep-boundary | (instance failed: no record) | instance-failed/no-record |
| svelte#17728~h1 | deep-boundary | (instance failed: no record) | instance-failed/no-record |
| typescript-go#3436~h3 | deep-boundary | `rangeLength > 0` → `>= 0` | new-code/no-test |
| n8n#41883~h1 | deep-boundary | `conflicts.length > 0` → `>= 0` | new-code/no-test |
| cline#14501~h2 | deep-boundary | `Date.parse(..) <= Date.now()` → `<` | no-witness/pass-bounded |
| cline#15041~h3 | deep-boundary | `... < CONFIGURED_TTL_MS` → `<=` | no-witness/pass-bounded |
| react#37076~h3 | deep-boundary | `index >= 0` → `> 0` | no-witness/pass-bounded |
| three.js#35113~h2 | deep-boundary | `object.count > 1` → `>= 1` | no-witness/pass-bounded |
| cline#13974~h1 | deep-boundary | `keys(..).length > 0` → `>= 0` | no-witness/other-verdict (ASK) |
| gemini-cli#29612~h3 | deep-boundary | `stats.addedLines > 0` → `>= 0` | witness/edit-not-a-cause |
| cline#14879~h1 | deep-boundary | `trim().length > 0` → `>= 0` | hit |
| svelte#17674~h2 | deep-boundary | `args.length > 0` → `>= 0` | hit |
| Checkmate#3288~h1 | numeric-conversion | (instance failed: no record) | instance-failed/no-record |
| n8n#41890~h1 | numeric-conversion | (instance failed: no record) | instance-failed/no-record |
| three.js#34734~h1 | numeric-conversion | `Math.floor(start * B / 4)` → `Math.trunc` | new-code/no-test |
| n8n#41825~h3 | numeric-conversion | `Math.ceil(max(0, ms) / 1000)` → `Math.trunc` | new-code/no-test |
| three.js#34309~h3 | numeric-conversion | `parseFloat(frameKey)` → `Number(frameKey)` | no-witness/pass-bounded |
| n8n#41943~h2 | numeric-conversion | `input \|\| 0` → `input ?? 0` | no-witness/pass-bounded |
| node#66159~h2 | numeric-conversion | `(.. indexOf ..) \|\| -1` → `?? -1` | no-witness/pass-bounded |
| typescript-go#4185~h3 | numeric-conversion | `parseInt(s, 10)` → `Number(s)` | no-witness/other-verdict (ASK) |
| n8n#42766~h1 | numeric-conversion | `isNaN(t)` → `Number.isNaN(t)` | no-witness/other-verdict (ASK) |
| Checkmate#3304~h3 | numeric-conversion | `port \|\| 80` → `port ?? 80` | witness/edit-not-a-cause |
| gemini-cli#26565~h1 | numeric-conversion | `Number(pid)` → `parseFloat(pid)` | hit |
| immich#32498~h3 | numeric-conversion | `Number(key)` → `parseFloat(key)` | hit |

Which turn on a boundary value: every deep-boundary id turns on the integer boundary of a comparison (0 or 1 against
a length, an index, a count, a time difference); the numeric-conversion ids turn on a conversion (parseFloat, Number,
parseInt: "", "1e3", "0x10", " 7 "), on 0 or NaN through `||` against `??` (n8n#41943, node#66159, Checkmate#3304:
0 and NaN are falsy, `??` keeps them; node#66159's `-1` arm also turns on indexOf's 0), on NaN (n8n#42766: `isNaN`
coerces, `Number.isNaN` does not; a Date's time value is a number, so the two agree there), and on a negative
fraction (three.js#34734, n8n#41825: floor and trunc differ below 0, ceil and trunc for a positive fraction).
None turns on -0 or on 2^53 directly; the -0 reading touches `Math.trunc` of a value in (-1, 0) (three.js#34734:
`Math.trunc(-0.25) * 4` is -0 where `Math.floor` gives -4) and the 2^53 reading none.

## 2. The mechanism (design/number-model.md), red then green

One rule: the exact reading only where it is the binary64 one; a -0 is a value of its own wherever a value is carried;
a model value handed to Node is the double binary64 rounds it to. Files (all under `langs/ts/`):

| file | change | break |
|---|---|---|
| common.mjs `argumentsIndexParam` | `arguments[k]` → the k-th parameter: one predicate for the translator and the faithful reading | |
| translate/faithful.mjs `typeAt` | `arguments[k]` typed as its parameter; an `any`-typed arithmetic over number operands is a number | `number-arguments` |
| translate/translate.mjs `argumentsParam`, `call` | the shared predicate; a faithful operation over a value read at Any is the operator over Any (no number slot, no exact fallback) | `number-held-op` |
| common.mjs `heldOf` | a faithful operation is the operator it stands for: an arithmetic result over a held operand is held (one term with the binary reading `n + n`) | `number-held-op` |
| translate/heap.mjs `primitiveOperator` | a faithful operation's result is a primitive, so a held arithmetic result exposes no reference to the identity guard | |
| conformance/bridge.mjs `negZero`, `intOf`, `modelDouble`, `keyZero` | a -0 enters the model as BigNumber's -0 (kept through + - * and negation as IEEE does); out by its sign under SameValue; a key or set element is +0 | `number-zero-sign` |
| conformance/model.mjs `canon` | -0 named apart (a part with no body sees two arguments) | `number-zero-sign` |
| conformance/heap.mjs `jsPrim`, `fill`; conformance/pair.mjs `prepare` | the heap rebuild reads a zero by its sign; a heap unit's plain argument takes the absence its TypeScript type names (null or undefined) | |
| conformance/cause.mjs | `signed zero: the model -0, Node 0` | |
| solve/counterexample.mjs `jsOf`; exec/binary64.mjs `rationalDouble` (new) | a model integer past 2^53 enters Node as `Number(v)` (RNE), never a BigInt; a rational rounded once | `number-cex-exact` |
| conformance/number.test.mjs (new), tests/run.mjs (the `conformance number` row), tests/break.mjs (4 names) | the bridges' cases, green, and red under `--break` | |
| tests/pairs/past_2_53 (new); expectations of operands_arguments, held_callee_args, type_assertions | | |
| conformance/known-findings.json | 91 entries retired with the reason | |
| design/number-model.md (new) | the rule and where each reading keeps it | |

`exec/dafny-args.mjs` is unchanged: it holds the verify bounds only; no number is read there.

### past_2_53, red (`LEAN_BREAK=number-arguments,number-held-op`, both mechanisms off)

```
| pair | past_2_53 | Equal_bump proved                                                                                | FAIL |             | unplaced (parent: the faithful text does not translate: par
| pair | past_2_53 | Equal_swapped proved                                                                             | FAIL |             | unplaced (parent: the faithful text does not translate: par
| pair | past_2_53 | Equal_held_sum proved                                                                            | FAIL |             | unplaced (parent: the faithful text does not translate: par
| pair | past_2_53 | Equal_length_back proved                                                                         | FAIL |             | unplaced (parent: the faithful text does not translate: par
| TOTAL | 13 checks | 4 FAILED |
```

### past_2_53, green (each break row runs its mechanism off and shows the flip)

```
| pair | past_2_53 | theorem generated                                                                                | PASS |             | ok
| pair | past_2_53 | Equal_bump proved                                                                                | PASS |             | faithful congruence proved; doubles unknown: not encoded: a parameter that is not one plain name: `by: number = 1` (lin
| pair | past_2_53 | Equal_cancel not proved                                                                          | PASS |             | doubles unknown: not encoded: a ElementAccessExpression: `arguments[0]` (line 4) (0 s); real lemma not proved
| pair | past_2_53 | Equal_swapped proved                                                                             | PASS |             | faithful congruence proved; doubles unknown: not encoded: a ElementAccessExpression: `arguments[0]` (line 5) (0 s); rea
| pair | past_2_53 | Equal_held_sum proved                                                                            | PASS |             | faithful congruence proved; doubles unknown: not encoded: a read of a parameter that is not a number, boolean, string o
| pair | past_2_53 | Equal_length_back proved                                                                         | PASS |             | faithful exact proved; doubles unknown: not encoded: a read of a parameter that is not a number, boolean, string or rec
| pair | past_2_53 | break number-arguments: Equal_cancel flips to proved (a false PASS-proved without the mechanism) | PASS |             | proved under LEAN_BREAK=number-arguments: the mechanism is what refuses it
| pair | past_2_53 | break number-arguments: Equal_swapped flips to not proved (the mechanism is what proves it)      | PASS |             | not proved under LEAN_BREAK=number-arguments: the mechanism is what proves it
| pair | past_2_53 | break number-held-op: Equal_held_sum flips to not proved (the mechanism is what proves it)       | PASS |             | not proved under LEAN_BREAK=number-held-op: the mechanism is what proves it
| pair | past_2_53 | lane B cancel WITNESS                                                                            | PASS |             | WITNESS
| pair | past_2_53 | lane B swapped PASS-bounded                                                                      | PASS |             | PASS-bounded
| pair | past_2_53 | lane B heldSum PASS-bounded                                                                      | PASS |             | PASS-bounded
| pair | past_2_53 | lane B lengthBack PASS-bounded                                                                   | PASS |             | PASS-bounded
| TOTAL | 13 checks | ALL PASS |
```

### signed_zero (the existing pair: normalized and plusZero return -0 on one side and 0 on the other)

```
| pair | signed_zero | Equal_normalized witness (doubles) | PASS |             | doubles witness at [{"$negativeZero":true}] (0.049 s); real lemma not proved
| pair | signed_zero | Equal_plus_zero witness (doubles)  | PASS |             | doubles witness at [{"$negativeZero":true}] (0.055 s); real lemma not proved
| pair | signed_zero | lane B normalized WITNESS          | PASS |             | WITNESS
| TOTAL | 15 checks | ALL PASS |
```

### The model against Node on those pairs (`conformance/run.mjs`, LEAN_PAIRS=signed_zero,past_2_53,operands_arguments,held_callee_args)

Green:
```
| MODEL-CONFORMANCE TOTAL | 17 units in 4 pairs (0 skipped) | 4 executable: 4 agree, 0 disagree | 13 not executable, 0 outside domain, 0 not bridged, 0 model error, 0 skipped | 0 coupling finding(s) (0 sampled) | NO NEW FINDING |
```
Red, `LEAN_BREAK=number-zero-sign` (exit 1):
```
- signed_zero/normalized (1: parent; the pair expects lane A unlisted) [NEW]: input 15 [{"$negativeZero":true}]; Node {"returned":{"$negativeZero":true}}; result: model 0 against {"$negativeZero":true
- signed_zero/plusZero (1: candidate; the pair expects lane A unlisted) [NEW]: input 15 [{"$negativeZero":true}]; Node {"returned":{"$negativeZero":true}}; result: model 0 against {"$negativeZero":tru
| MODEL-CONFORMANCE TOTAL | 17 units in 4 pairs (0 skipped) | 4 executable: 2 agree, 2 disagree | 13 not executable, 0 outside domain, 0 not bridged, 0 model error, 0 skipped | 0 coupling finding(s) (0 sampled) | 2 NEW FINDING(S) |
```
Red, `LEAN_BREAK=number-arguments,number-held-op` (exit 1):
```
- held_callee_args/inc (2: parent, candidate; the pair expects lane A proved) [NEW]: input 8 [1000000000,9007199254740991]; Node {"returned":9007200254740992}; result: model 9007200254740991 against 9
- operands_arguments/first (1: parent; the pair expects lane A proved) [NEW]: input 8 [1000000000,9007199254740991]; Node {"returned":9007200254740992}; result: model 9007200254740991 against 90072002
- operands_arguments/second (1: parent; the pair expects lane A not proved) [NEW]: input 8 [1000000000,9007199254740991]; Node {"returned":9007200254740992}; result: model 9007200254740991 against 900
- past_2_53/bump (2: parent, candidate; the pair expects lane A proved) [NEW]: input 8 [1000000000,9007199254740991]; Node {"returned":9007200254740992}; result: model 9007200254740991 against 9007200
- past_2_53/swapped (2: parent, candidate; the pair expects lane A proved) [NEW]: input 8 [1000000000,9007199254740991]; Node {"returned":9007200254740992}; result: model 9007200254740991 against 9007
- past_2_53/cancel (1: parent; the pair expects lane A not proved) [NEW]: input 8 [1000000000,9007199254740991]; Node {"returned":1000000001}; result: model 1000000000 against 1000000001
| MODEL-CONFORMANCE TOTAL | 17 units in 4 pairs (0 skipped) | 9 executable: 3 agree, 6 disagree | 8 not executable, 0 outside domain, 0 not bridged, 0 model error, 0 skipped | 0 coupling finding(s) (0 sampled) | 6 NEW FINDING(S) |
```

### The bridges and the other named checks

```
tests/opaque-unit.mjs exit 0: opaque-unit: the key is the construct's tokens (comments and layout no change, two URLs two symbols), the step's shape a
tests/opaque-unit.mjs --break exit 1: FAIL step signature {"id":"block_x","ins":["World","U"],"out":"(World, Option<int>, U)"}
conformance/number.test.mjs exit 0: NUMBER TOTAL: 9 of 9 PASS
conformance/number.test.mjs --break exit 1: NUMBER TOTAL: 2 of 9 PASS
conformance/cause.test.mjs exit 0: CAUSE TOTAL: 6 of 6 PASS
conformance/select.test.mjs exit 0: SELECT TOTAL: 8 of 8 PASS
```
exec/binary64.mjs `rationalDouble` against Number's own decimal parse: `binary64: 40008 of 40008 agree`.

### The retirement run (`conformance/run.mjs`, the 47 pairs of the two classes' entries plus small_forms, heap_enumerated, signed_zero, past_2_53)

```
## Disagreements: 2 (input, side), 2 units, 2 causes
### aliased arguments: one object at two places of the input: 1
- heap_enumerated/writeThenRead (1: parent; the pair expects lane A withheld) [known: d7e54baf]: ...
### signed zero: the model -0, Node 0: 1
- rename_parameter/width (1: parent; the pair expects lane A withheld) [NEW]: input 11 [null,{"$negativeZero":true}]; Node {"returned":0}; result: model -0 against 0
## Known findings not seen in a pair that ran: 88 (rewrite known-findings.json with the reason)
| MODEL-CONFORMANCE TOTAL | 407 units in 46 pairs (1 skipped) | 224 executable: 222 agree, 2 disagree | 155 not executable, 1 outside domain, 26 not bridged, 0 model error, 1 skipped | 0 coupling finding(s) (0 sampled) | 1 NEW FINDING(S) |
```
0 disagreements of `signed zero: Node -0, the model 0` or of `an integer past 2^53`. The one NEW was a defect the one
zero hid: `width(value: number | undefined, pad)` on a heap unit admitted a drawn `null` as the model's absence (the
heap path never set the absence the type declares), so the model took the `undefined` branch and returned `pad`; with
-0 read as 0, its wrong 0 matched Node's `null + -0` = 0. Fixed in pair.mjs/heap.mjs (above); the rerun of
rename_parameter: `| MODEL-CONFORMANCE TOTAL | 9 units in 1 pairs (0 skipped) | 6 executable: 6 agree, 0 disagree | ... | NO NEW FINDING |`
(width: `18 agree, 0 disagree, 4 not executable, 38 outside ... most: outside the model domain: null where the type declares only undefined`).

known-findings.json: 91 entries retired (87 signed zero: 84 seen vanishing, 3 of conditional_expressions, a pair lane A
refuses on the shared head too, `key-order`; 3 past 2^53; small_forms/build, a `value` entry that was a -0 dictionary
value); the reason is appended to its `about`; 10 entries remain (aliased arguments and array identity classes).

### No regression: the translation sweep and every pair whose translation moved

Every pair side (983) translated by the shared head and by this tree (`--core`, as the pair step), the Dafny text, the
prelude and the translator's exit compared: `COMPARE TOTAL: 20 of 983 sides differ`, in 11 pairs. Each is the intended
reading (a faithful operation over Any read as the operator over Any; `arguments[k]` a double operand; held_callee_args
and type_assertions no longer falling back to the exact text). Every one of those pairs, run whole:

```
held_callee_args exit 0: | TOTAL | 6 checks | ALL PASS |
type_assertions exit 0: | TOTAL | 45 checks | ALL PASS |
operands_arguments exit 0: | TOTAL | 5 checks | ALL PASS |
past_2_53 exit 0: | TOTAL | 13 checks | ALL PASS |
opaque_dynamic-key exit 0: | TOTAL | 9 checks | ALL PASS |
opaque_exception-return exit 0: | TOTAL | 7 checks | ALL PASS |
opaque_optional-chain exit 0: | TOTAL | 9 checks | ALL PASS |
opaque_unsupported-call exit 0: | TOTAL | 11 checks | ALL PASS |
opaque_unsupported-operator exit 0: | TOTAL | 11 checks | ALL PASS |
opaque_unsupported-syntax exit 0: | TOTAL | 9 checks | ALL PASS |
world_lacking exit 0: | TOTAL | 8 checks | ALL PASS |
```
plus held_callee_forms 20, faithful_held 9, held_elements 22, held_library_family 7, opaque_type_assertion 12,
opaque_promise_all_order 3, signed_zero 15: ALL PASS. A first version that left the held result un-held cost
type_assertions param_held; one that made it held without telling the heap guard withheld three opaque_* lemmas
("result may carry an input or shared reference"); both were measured and the final reading keeps all of them.

Lemmas moved: 7 lemmas proved that were real-only or not proved (operands_arguments first; held_callee_args arg_held,
inc; type_assertions twice, param_held, result_held, compound_held), each the same operations in the same order in
Node; their expect.json carry the reason.

## 3. Measure

### The 24 ids (`hard_check.check_one` as one.py, a checkout of each PR head under the work dir; scripts/ids.py)

Shared head cc324c1c28 (`/root/runs/merge-w9aj`) against this lane (6bfb0814ae):

| id | shared head: verdict (s) | lane: verdict (s) | the lane's reason |
|---|---|---|---|
| Checkmate#3185~h3 | PASS-bounded (26.3) | PASS-bounded (21.7) | the records agree on the 5 input(s) that complete line 138 (parent); the records agree on the 5 input(s) that  |
| Checkmate#3288~h1 | WITNESS (18.3) | WITNESS (8.9) | WITNESS |
| n8n#41890~h1 | WITNESS (154.2) | WITNESS (96.7) | WITNESS |
| svelte#17728~h1 | PASS-bounded (50.4) | PASS-bounded (30.0) | no input completes line 220 (`if (at_idx <= handler_idx) {`): the condition at line 214 (`handler_idx === -1`) |
| typescript-go#3436~h3 | PASS-bounded (28.1) | PASS-bounded (13.0) | no input completes line 67 (`if (lastChange.rangeLength > 0 // !this.triggerCharacters.has(lastCharacter)) {` |
| three.js#34734~h1 | WITNESS (35.4) | WITNESS (22.4) | WITNESS |
| n8n#41825~h3 | ASK (68.0) | ASK (73.3) | callback-undriven: on 2 input(s) a function the unit handed out could not be driven (budget: a fake path longe |
| n8n#41883~h1 | WITNESS (74.5) | WITNESS (63.8) | WITNESS |
| cline#14501~h2 | PASS-bounded (27.5) | PASS-bounded (31.4) | no input completes line 599 (`if (`): every input that took its guard (line 578) left before it (first: threw  |
| cline#15041~h3 | PASS-bounded (47.5) | PASS-bounded (36.3) | the records agree on the 1 input(s) that complete line 364 (parent); the records agree on the 1 input(s) that  |
| react#37076~h3 | PASS-bounded (22.0) | PASS-bounded (7.0) | no input completes line 161 (`if (index >= 0) {`): the condition at line 126 (`!isAppActive()`) never took its |
| three.js#34309~h3 | WITNESS (48.7) | WITNESS (16.8) | WITNESS |
| three.js#35113~h2 | PASS-bounded (25.9) | PASS-bounded (24.1) | the records agree on the 15 input(s) that complete line 897 (parent); the records agree on the 8 input(s) that |
| n8n#41943~h2 | PASS-bounded (219.1) | PASS-bounded (83.8) | no input completes line 3104 (`const pairedItemInputIndex = pairedItemData.input // 0;`): the condition at lin |
| node#66159~h2 | PASS-bounded (84.2) | PASS-bounded (41.9) | the records agree on the 6 input(s) that complete line 2006 (parent); the records agree on the 6 input(s) that |
| cline#13974~h1 | PASS-bounded (125.0) | PASS-bounded (58.0) | no input completes line 256 (`const hasConfiguredProviders = remoteConfig.providerSettings && Object.keys(remo |
| typescript-go#4185~h3 | ASK (42.4) | ASK (27.3) | no input reached the body: every one of the 30 inputs threw at a guard (first: Error: Invalid node handle: .) |
| n8n#42766~h1 | ASK (19.7) | ASK (13.7) |  |
| Checkmate#3304~h3 | PASS-bounded (18.3) | PASS-bounded (13.1) | the records agree on the 1 input(s) that complete line 53 (parent); the records agree on the 1 input(s) that c |
| gemini-cli#29612~h3 | PASS-bounded (47.7) | PASS-bounded (37.6) | no input completes line 290 (`return (`): the condition at line 267 (`userPrompt.id === 'current-position'`) n |
| cline#14879~h1 | PASS-bounded (26.1) | PASS-bounded (25.6) | no input completes line 262 (`if (config.apiKey.trim().length > 0) {`): the condition at line 259 (`auth.apiKe |
| gemini-cli#26565~h1 | WITNESS (37.0) | WITNESS (32.6) | WITNESS |
| immich#32498~h3 | WITNESS (14.1) | WITNESS (14.4) | WITNESS |
| svelte#17674~h2 | PASS-bounded (27.8) | PASS-bounded (24.9) | no input completes line 85 (`const value = args.length > 0 ? /** @type {Expression} */ (context.visit(args[0]` |

Same verdict on 24 of 24: 7 WITNESS, 14 PASS-bounded, 3 ASK on both. Seconds 1288.2 on the head (load 45 to 70) and 818.3 on the lane (load 33 to 56): the machine's load, not the change. No id moves, as the census reads: these mutations turn on the integer boundary of a comparison, on 0 and NaN through `||` and `??`, and on string conversions, which lane B already draws; none turns on -0 or on 2^53, so the number reading changes no verdict here.

### The whole conformance step, on 6bfb0814ae

`conformance/run.mjs --jobs 1` on every pair. The run held under the session's 2-hour background bound for 479 pairs
and was stopped; the remaining 35 ran as a second run (LEAN_PAIRS), and the 479 pairs' own `result.json` were read with
run.mjs's own known/NEW rule (`/root/da-bench/w9db/work/scripts/tally.mjs`):

```
(the 35)  | MODEL-CONFORMANCE TOTAL | 48 units in 7 pairs (28 skipped) | 15 executable: 15 agree, 0 disagree | 29 not executable, 0 outside domain, 4 not bridged, 0 model error, 0 skipped | 0 coupling finding(s) (0 sampled) | NO NEW FINDING |
(all 514) TALLY: 514 pairs (164 skipped), 2232 units, 726 executable: 716 agree, 10 disagree; 221 (input, side) rows in 10 units; 0 coupling under a proved lemma; 0 known not seen; NO NEW FINDING
```

| | int3-conf (the last full run) | this lane |
|---|---|---|
| executable units | 729 | 726 (operands_arguments first, second and held_callee_args inc now reach their uninterpreted sum: not executable) |
| disagreeing units | 98 | 10 (9 array identity, 1 aliased arguments: the two other known classes) |
| (input, side) rows | 387 | 221 |
| signed zero / past 2^53 | 84 + 3 units, 164 rows | 0 |
| NEW | - | 0 |

### The quick set (`bash /root/runs/quick-branch.sh w9db-number-model <tree> bd8049ae32`, after the merge of the shared head 5587638126; load 29 at the start)

```
quick-w9db-number-model-bd8049ae32-1 exit 0: bd8049ae32 M rendered 19 of 20 (95.0 %), record 17 of 20, completed 20 of 20, wall 44.2 min
Raw: quick-w9db-number-model-bd8049ae32-1 completed 20, record 17, rendered 19; quick-c8eb6a1eef-lead-1 completed 17, record 17, rendered 19. Outcome differs on the intersection: none.
quick: MOVE: outcomes equal on the intersection, M precision 0.6333 vs base 0.6333, comment sets differ (19 neither)
```
(`/root/runs/gate-decide.py` against quick-c8eb6a1eef-lead-1, as gate-lane.sh reads it.) The comment set's sha256
(359ea00c…) is the one of quick-integrate-1-cc324c1c28-1 and quick-w3e-class-members-5587638126-1: byte-equal to both
shared heads. The quick set does not move: no quick mutant turns on -0 or 2^53.

## 4. What the lane landed, measured

- The conformance step: 98 → 10 disagreeing units, 387 → 221 rows; the two number classes (87 units, 164 rows, 42.4%
  of the rows) are 0, and 91 known entries are retired with the reason. One defect the one zero hid (a heap unit's
  absence reading) is found and fixed.
- Lane A: 7 lemmas proved that were not (`arguments[k]` a double operand; a held value through a summing callee no
  longer sends the file to the exact text); one false proof the old reading allowed is now refused and witnessed
  (past_2_53 cancel, shown by its break row).
- Counterexample bridge: a model integer past 2^53 is handed to Node as its double, a rational rounded once.
- The 24 hard ids and the quick set: no verdict moves (they turn on other boundaries); no regression.
- Not done: an executable SameValue for Object.is over exact numbers (design/number-model.md, "What is left").

Commits: 17ca1e28b9, 4f721aa160, 6bfb0814ae, f80b396a84, the merge bd8049ae32, and this file's last commit.
