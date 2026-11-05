# w9cu3-construct-coverage: the next constructs in census order — result

Lane `w9cu3-construct-coverage`, branch `lane/w9cu3-construct-coverage`, from the shared head cc324c1c28 (unchanged at
the end of the lane: `git -C /root/runs/merge-w9aj rev-parse HEAD` = cc324c1c28, so no merge commit). Before tree: a
worktree of cc324c1c28 at `/root/da-bench/w9cu3/work/lean-before`. Work dir `/root/da-bench/w9cu3/work`. Design note:
`langs/ts/design/w9cu-language-coverage.md`, sections 6-9 (new) and Next. Model: Claude Opus 5.5 (the commits carry the
brief's `Co-Authored-By: Claude Fable 5.1` line).

Commits:
- 7dda450772: levers 1 and 2 (an imported class's `new`: key-order, then copied-argument), pairs `key_order_imported_class`, `handed_outside_new`.
- 84a0860831: lever 3 (a same-file call's result order), pair `key_order_callee_result`.
- 4621a12082: lever 4 (a held value written into a field no code of the file reads), pair `held_unread_field`; re-cuts of `fixtures/escapes/ts/type_assertion.ts` and `tests/handed-key-order.mjs` (`sameFileResult`); design sections 6-9.
- 9e85fae65f: design section 6 text.
- the last commit: this file and the scripts beside it (`lane/w9cu3-construct-coverage-*`).

## 1. The census before

Sources (w9cu2's scripts, `lane/w9cu3-construct-coverage-census_records.py`, `-census_table.py`): dev = the calibration
records of the 266 dev PRs (`calib/records/lean`, lean dbe9a32fbe); easy = `s75-cc324c1c28-dac7578e2a57-1` (the shared
head, 75 records); hard = `hard-all-f2ddb887d4-daa34681e63c-1` (the last wide hard run, 99 records); dev mutants =
`dev-f2ddb887d4-daa34681e63c-1` (22 records). Distinct units (a PR's file and unit, mutants once): first / alone / at all.

distinct refused units: 2378 ; rows: 2692
| rule | distinct: first / alone / at all | dev | easy | hard | dev mutants |
|---|---|---|---|---|---|
| ts-strict | 509 / 255 / 708 | 491 / 238 / 688 | 10 / 8 / 13 | 18 / 11 / 27 | 1 / 1 / 2 |
| read-after-call | 259 / 214 / 408 | 246 / 203 / 395 | 7 / 6 / 8 | 13 / 11 / 15 | 2 / 1 / 2 |
| type-assertion | 171 / 132 / 327 | 158 / 118 / 318 | 2 / 1 / 2 | 18 / 17 / 18 | 3 / 2 / 4 |
| untyped-js | 209 / 128 / 221 | 202 / 126 / 214 | 6 / 1 / 6 | 6 / 1 / 7 | 2 / 1 / 2 |
| unresolved-module | 178 / 100 / 496 | 150 / 84 / 469 | 7 / 3 / 15 | 34 / 17 / 53 | 1 / 0 / 3 |
| global-read | 203 / 76 / 349 | 201 / 72 / 346 | 0 / 0 / 1 | 5 / 4 / 9 | - |
| copied-argument | 75 / 73 / 76 | 74 / 72 / 75 | 1 / 1 / 1 | 2 / 2 / 2 | - |
| param-mutation | 48 / 32 / 94 | 48 / 32 / 94 | - | - | - |
| definite-assignment | 78 / 29 / 106 | 73 / 26 / 97 | 3 / 1 / 3 | 7 / 3 / 13 | - |
| alias-mutation | 51 / 29 / 96 | 51 / 29 / 96 | - | - | - |
| unsupported-call | 49 / 28 / 96 | 47 / 28 / 92 | 1 / 0 / 1 | 1 / 0 / 4 | - |
| reference-key | 27 / 27 / 27 | 26 / 26 / 26 | - | 3 / 3 / 3 | - |
| index-assign | 29 / 23 / 44 | 29 / 23 / 44 | - | - | - |
| bitwise | 29 / 23 / 40 | 29 / 23 / 40 | - | - | - |
| key-order | 25 / 23 / 29 | 0 / 0 / 3 | 4 / 4 / 4 | 20 / 18 / 23 | 1 / 1 / 1 |
| prototype | 28 / 21 / 58 | 24 / 17 / 54 | 1 / 1 / 1 | 9 / 7 / 11 | - |
| promise-all-order | 20 / 19 / 21 | 11 / 10 / 12 | 7 / 7 / 7 | 5 / 5 / 5 | - |
| reference-equality | 25 / 18 / 48 | 20 / 12 / 41 | 3 / 3 / 3 | 5 / 4 / 9 | - |
| closure-mutation | 31 / 17 / 179 | 31 / 17 / 179 | - | - | - |
| async | 23 / 17 / 32 | 19 / 11 / 27 | 2 / 2 / 2 | 7 / 5 / 9 | - |
| var | 62 / 16 / 69 | 62 / 16 / 69 | - | - | - |
| non-null-assertion | 20 / 15 / 34 | 17 / 12 / 29 | 1 / 1 / 2 | 4 / 3 / 7 | - |
| class | 16 / 15 / 18 | 16 / 15 / 17 | - | 1 / 1 / 2 | - |
| property-assign | 34 / 14 / 92 | 34 / 14 / 92 | - | - | - |
| promise | 14 / 13 / 67 | 14 / 13 / 67 | - | - | - |
| optional-chain | 12 / 10 / 28 | 12 / 10 / 28 | - | - | - |
| promise-pending | 10 / 9 / 73 | 9 / 7 / 68 | 0 / 0 / 1 | 2 / 2 / 8 | - |
| param-form | 8 / 8 / 8 | 8 / 8 / 8 | - | - | - |
| unsupported-member | 25 / 7 / 56 | 25 / 7 / 55 | - | 0 / 0 / 1 | - |

The three named constructs split by refusing message (`-rule_msgs.py`, distinct units, first rule):
- **key-order** (25 first / 23 alone; 20 of them hard): "an own object whose type the unit may reorder before the hand" 10
  (cline#14078 x7, cline#13857 x2, gemini-cli#27971 `hardenHistory`); "a `new X`, whose constructor makes its keys in an
  order this reading does not hold" 6 (Checkmate#3979 `buildWorker`, cline#13652, n8n#41805, n8n#41825 x2, n8n#42311
  `handleStopExecution`); "the result of the same-file call f" 4 (cline#13583, n8n#41959, n8n#41972 `storeInbound`,
  Checkmate#3831); "a choice between records of different key orders" 4. No unit in these sets stops first at a for-in
  key-order (three.js#34309~h3 holds one behind untyped-js, w9cl's class).
- **type-assertion** (171 / 132; hard 18 / 17): on the hard set, a same-file callee's asserted result 6, a held value
  written into a field in place 5 (cline#14078 `messages`, `promptsInQueue`), a literal / spread / `Object.keys` slot the
  rest. The dev records (dbe9a32fbe) name no slot.
- **non-null-assertion** (20 / 15; hard 4 / 3): read by the unit itself (n8n#41943 `sourceData!.previousNode` in a try in
  a loop; typescript-go#4642 `this.toPath!` handed to a same-file constructor).

Truth units of the hard set refused by these rules (`-truth_rules.py`): Checkmate#3979~h2 `buildWorker` (key-order, ASK),
n8n#41972~h2 `storeInbound` (key-order, WITNESS/edit-not-a-cause), n8n#42311~h3 `handleStopExecution` (key-order, hit),
cline#13583~h3, n8n#41951~h1, n8n#41959~h1 (key-order, hit), n8n#41943~h1/h2 and typescript-go#4642~h3 (non-null), cline#15041~h3 and n8n#42766~h1 (type-assertion).

## 2. The levers (order: the census' sub-cases by count, where a reading with real semantics exists)

### Lever 1, key-order: a `new` of an imported class (design section 6)
Every "a `new X`" key-order refusal was an imported class: `keyOrderOf` took the alias's first declaration, the import
specifier, a node of this file. `translate.mjs classDeclOf` resolves the alias; another module's class is the outside
constructor's object (own). Break `import-new-class`.

### Lever 2, copied-argument: an outside constructor's object nested in a handed value (design section 6)
The same units then stopped at copied-argument ("a new object whose inner identities this reading does not fix"). The
constructor is an effect call handing each argument through `handedArg`, so the `new`'s value names every identity inside:
its skeleton part is the class, named by `importIdentity` (`outsideClassNew`). Break `outside-new-parts`.

### Lever 3, key-order: the result of a same-file call (design section 7)
`calleeKeyOrder`: the callee's returns read in the callee (one order; a no-record return takes any; a choice refused), each
plain parameter the caller's argument, an own part re-checked at the caller's hand; an overridable this-call stays refused.
Break `callee-result-order`.

### Lever 4, type-assertion: a held value written into a field no code of the file reads (design section 8)
`common.mjs unreadFieldWrite`, inside `outsideSlot` (one test for the lint, the translator and `nonNullHanded`): a plain
`=` write of a named field no code of the file reads (name, literal key, destructuring) or enumerates (spread,
Object.values/entries/assign, for-in, computed key) is the outside's slot. Break `unread-field`; the existing
`assertion-read` break (w1g) flips the pair's witnessed row.

### Not landed: non-null-assertion read by the unit itself (design section 9)
Its real reading needs a throw in the middle of an expression (`undefined.f`, `undefined()`), which the value reading has
no channel for (the same reason `reduce` without an initial value is refused); hoisting the test before the statement drops
the statement's earlier effects. The operation side is that channel, a change to the value reading itself; the number side
(`undefined + 1` is NaN) is lane w9db's. Neither is done here; told on the channel.

## 3. Red, then green, with the breaks (verbatim)

Red on the before tree (each pair copied into `lean-before`, run, removed), and the before translator's refusal:
```
| kind | name                     | check             | res  | lsc accepts | detail
| pair | key_order_imported_class | theorem generated | FAIL |             | arent input /root/da-bench/w9cu3/work/tmp/lean-ts-4i6N8v/pair_key_order_imported_class/parent.dfy does not exist (the trans
| TOTAL | 1 checks | 1 FAILED |
exit 1
translate: parent.ts:8: key-order: a record handed to an outside call is read with its key order, which the outside may observe (JSON.stringify writes the keys in it); here it is a `new Session`, whos
```
```
| kind | name               | check             | res  | lsc accepts | detail
| pair | handed_outside_new | theorem generated | FAIL |             |  the parent input /root/da-bench/w9cu3/work/tmp/lean-ts-EAULHD/pair_handed_outside_new/parent.dfy does not exist (the translator 
| TOTAL | 1 checks | 1 FAILED |
translate: parent.ts:8: key-order: a record handed to an outside call is read with its key order, ...; here it is a `new Wrap`, whose constructor makes its keys in an order this reading does not hold
```
```
| kind | name                    | check             | res  | lsc accepts | detail
| pair | key_order_callee_result | theorem generated | FAIL |             | parent input /root/da-bench/w9cu3/work/tmp/lean-ts-fZQsF9/pair_key_order_callee_result/parent.dfy does not exist (the transl
| TOTAL | 1 checks | 1 FAILED |
translate: parent.ts:14: key-order: ...; here it is the result of the same-file call `mk`, a record it builds in an order this reading does not hold
```
```
| kind | name              | check             | res  | lsc accepts | detail
| pair | held_unread_field | theorem generated | FAIL |             | : the parent input /root/da-bench/w9cu3/work/tmp/lean-ts-YJ4glh/pair_held_unread_field/parent.dfy does not exist (the translator p
| TOTAL | 1 checks | 1 FAILED |
exit 1
translate: outside the subset:
  tests/pairs/held_unread_field/parent.ts:7:100  type-assertion  `raw as string[]` holds a value whose type nothing checked (an `as` that narrows, or an any or unknown value), and this slot reads it a
```

Green on the final code (9e85fae65f), the battery one at a time (`pairs-final.log`; full tables in `pairs-final/`):
```
pair held_elements exit 0: | TOTAL | 22 checks | ALL PASS |
pair held_callee_args exit 0: | TOTAL | 6 checks | ALL PASS |
pair held_callee_forms exit 0: | TOTAL | 20 checks | ALL PASS |
pair held_library_family exit 0: | TOTAL | 7 checks | ALL PASS |
pair key_order_param_path exit 0: | TOTAL | 18 checks | ALL PASS |
pair nonnull_handed exit 0: | TOTAL | 10 checks | ALL PASS |
pair unresolved_target exit 0: | TOTAL | 3 checks | ALL PASS |
pair key_order_imported_class exit 0: | TOTAL | 9 checks | ALL PASS |
pair handed_outside_new exit 0: | TOTAL | 9 checks | ALL PASS |
pair key_order_callee_result exit 0: | TOTAL | 19 checks | ALL PASS |
pair held_unread_field exit 0: | TOTAL | 8 checks | ALL PASS |
pair handed_key_order exit 0: | TOTAL | 31 checks | ALL PASS |
pair handed_key_order_callee exit 0: | TOTAL | 17 checks | ALL PASS |
pair copied_argument exit 0: | TOTAL | 10 checks | ALL PASS |
pair opaque_copied_argument exit 0: | TOTAL | 17 checks | ALL PASS |
pair fresh_local_handed exit 0: | TOTAL | 2 checks | ALL PASS |
pair fresh_tree_handed exit 0: | TOTAL | 3 checks | ALL PASS |
pair render_handed_card exit 0: | TOTAL | 3 checks | ALL PASS |
pair type_assertions exit 0: | TOTAL | 45 checks | ALL PASS |
pair opaque_type_assertion exit 0: | TOTAL | 12 checks | ALL PASS |
pair faithful_held exit 0: | TOTAL | 9 checks | ALL PASS |
pair non_null exit 0: | TOTAL | 5 checks | ALL PASS |
pair dict_order exit 0: | TOTAL | 16 checks | ALL PASS |
pair forin_order exit 0: | TOTAL | 19 checks | ALL PASS |
done
```
w9cu2's seven pairs (`held_elements`, `held_callee_args`, `held_callee_forms`, `held_library_family`,
`key_order_param_path`, `nonnull_handed`, `unresolved_target`) are green; so are the related key-order, copied-argument,
type-assertion and non-null pairs.

The new pairs' full tables:
```
| kind | name                     | check                             | res  | lsc accepts | detail
| pair | key_order_imported_class | theorem generated                 | PASS |             | ok
| pair | key_order_imported_class | Equal_hand_own proved             | PASS |             | proved
| pair | key_order_imported_class | Equal_hand_in_literal proved      | PASS |             | proved
| pair | key_order_imported_class | Equal_reordered not proved        | PASS |             | not proved
| pair | key_order_imported_class | Equal_swapped not proved          | PASS |             | not proved
| pair | key_order_imported_class | lane B handOwn PASS-bounded       | PASS |             | PASS-bounded
| pair | key_order_imported_class | lane B handInLiteral PASS-bounded | PASS |             | PASS-bounded
| pair | key_order_imported_class | lane B reordered WITNESS          | PASS |             | WITNESS
| pair | key_order_imported_class | lane B swapped WITNESS            | PASS |             | WITNESS
| TOTAL | 9 checks | ALL PASS |
| kind | name               | check                             | res  | lsc accepts | detail
| pair | handed_outside_new | theorem generated                 | PASS |             | ok
| pair | handed_outside_new | Equal_keep_named proved           | PASS |             | proved
| pair | handed_outside_new | Equal_keep_copy not proved        | PASS |             | not proved
| pair | handed_outside_new | Equal_keep_nested proved          | PASS |             | proved
| pair | handed_outside_new | Equal_keep_nested_copy not proved | PASS |             | not proved
| pair | handed_outside_new | lane B keepNamed PASS-bounded     | PASS |             | PASS-bounded
| pair | handed_outside_new | lane B keepCopy WITNESS           | PASS |             | WITNESS
| pair | handed_outside_new | lane B keepNested PASS-bounded    | PASS |             | PASS-bounded
| pair | handed_outside_new | lane B keepNestedCopy WITNESS     | PASS |             | WITNESS
| TOTAL | 9 checks | ALL PASS |
| kind | name                    | check                          | res  | lsc accepts | detail
| pair | key_order_callee_result | theorem generated              | PASS |             | ok
| pair | key_order_callee_result | Equal_mk proved                | PASS |             | proved
| pair | key_order_callee_result | Equal_mk_local proved          | PASS |             | proved
| pair | key_order_callee_result | Equal_pass proved              | PASS |             | proved
| pair | key_order_callee_result | Equal_maybe proved             | PASS |             | proved
| pair | key_order_callee_result | Equal_enc proved               | PASS |             | proved
| pair | key_order_callee_result | Equal_loc proved               | PASS |             | proved
| pair | key_order_callee_result | Equal_built not proved         | PASS |             | not proved
| pair | key_order_callee_result | Equal_via_helper not proved    | PASS |             | not proved
| pair | key_order_callee_result | Equal_built_local proved       | PASS |             | proved
| pair | key_order_callee_result | Equal_through_param not proved | PASS |             | not proved
| pair | key_order_callee_result | Equal_maybe_built proved       | PASS |             | proved
| pair | key_order_callee_result | Equal_located proved           | PASS |             | proved
| pair | key_order_callee_result | lane B built WITNESS           | PASS |             | WITNESS
| pair | key_order_callee_result | lane B viaHelper WITNESS       | PASS |             | WITNESS
| pair | key_order_callee_result | lane B builtLocal PASS-bounded | PASS |             | PASS-bounded
| pair | key_order_callee_result | lane B throughParam WITNESS    | PASS |             | WITNESS
| pair | key_order_callee_result | lane B maybeBuilt PASS-bounded | PASS |             | PASS-bounded
| pair | key_order_callee_result | lane B located PASS-bounded    | PASS |             | PASS-bounded
| TOTAL | 19 checks | ALL PASS |
| kind | name              | check                                                                                             | res  | lsc accepts | detail
| pair | held_unread_field | theorem generated                                                                                 | PASS |             | ok
| pair | held_unread_field | Equal_set_queue proved                                                                            | PASS |             | proved
| pair | held_unread_field | Equal_set_other not proved                                                                        | PASS |             | not proved
| pair | held_unread_field | Equal_set_literal proved                                                                          | PASS |             | proved
| pair | held_unread_field | break assertion-read: Equal_set_other flips to proved (a false PASS-proved without the mechanism) | PASS |             | proved under LEAN_BREAK=assertion-read: the mechan
| pair | held_unread_field | lane B setQueue PASS-bounded                                                                      | PASS |             | PASS-bounded
| pair | held_unread_field | lane B setOther WITNESS                                                                           | PASS |             | WITNESS
| pair | held_unread_field | lane B setLiteral PASS-bounded                                                                    | PASS |             | PASS-bounded
| TOTAL | 8 checks | ALL PASS |
```

Under each lever's break (the levers admit: three have no false proof of their own, so their break refuses again and the
pair goes red; lever 4's conversion has one, the `assertion-read` row above):
```
LEAN_BREAK=import-new-class    key_order_imported_class: | TOTAL | 1 checks | 1 FAILED |
LEAN_BREAK=outside-new-parts   handed_outside_new:       | TOTAL | 1 checks | 1 FAILED |
LEAN_BREAK=callee-result-order key_order_callee_result:  | TOTAL | 1 checks | 1 FAILED |
LEAN_BREAK=unread-field        held_unread_field:        | TOTAL | 1 checks | 1 FAILED |
```
Why three breaks show no false proof: an imported instance is handed as the outside's object exactly as an outside call's
answer is; the outside `new`'s value already carries its arguments' identity terms (a copy is `handed_fresh` at the
constructor's own call: `handed_outside_new` keepCopy is not proved and witnessed with the lever on); a changed callee is
another term through copied-argument's `handed_call_<hash of the reached code>`, and a caller's literal through a parameter
is ordered at the callee's own call (w9y). The levers relax refusals where those terms already decide.

Check files on the final code:
```
handed-key-order exit 0: | HANDED KEY ORDER | 15 rows | ALL PASS |
handed-key-order --break exit 1: | HANDED KEY ORDER --break | 15 rows | 7 FAILED |   (the 7 refusal rows translate, by design)
opaque-unit --break exit 1: FAIL step signature {"id":"block_x","ins":["World","U"],"out":"(World, Option<int>, U)"}
w1g-opaque-handed exit 0; --break exit 1
refusal-path-space exit 0
```
`tests/handed-key-order.mjs`: its `sameFileResult` row (a callee returning one literal) is the shape lever 3 reads; re-cut
to a callee whose returns build two orders (still refused), and the one-order callee is a read row (`sameFileBuilt`, with
its order beside it): 15 rows.

Escapes: the fixtures whose rule is one the levers touch (key-order, copied-argument, type-assertion, non-null-assertion;
6 of 251; `-escapes.mjs`, the suite's escapes logic alone). Before (cc324c1c28), then after (final, with the re-cut):
```
{"name":"forin_order_outside_record","want":"key-order","lintOk":true,"lintStatus":1,"translateRefuses":true}
{"name":"held_overridable_method","want":"type-assertion","lintOk":true,"lintStatus":1,"translateRefuses":null}
{"name":"non_null_assertion","want":"non-null-assertion","lintOk":true,"lintStatus":1,"translateRefuses":true}
{"name":"opaque_values","want":"non-null-assertion","lintOk":true,"lintStatus":1,"translateRefuses":true}
{"name":"proof_hunt_key_order","want":"key-order","lintOk":true,"lintStatus":1,"translateRefuses":true}
{"name":"type_assertion","want":"type-assertion","lintOk":true,"lintStatus":1,"translateRefuses":null}
---
{"name":"forin_order_outside_record","want":"key-order","lintOk":true,"lintStatus":1,"translateRefuses":true}
{"name":"held_overridable_method","want":"type-assertion","lintOk":true,"lintStatus":1,"translateRefuses":null}
{"name":"non_null_assertion","want":"non-null-assertion","lintOk":true,"lintStatus":1,"translateRefuses":true}
{"name":"opaque_values","want":"non-null-assertion","lintOk":true,"lintStatus":1,"translateRefuses":true}
{"name":"proof_hunt_key_order","want":"key-order","lintOk":true,"lintStatus":1,"translateRefuses":true}
{"name":"type_assertion","want":"type-assertion","lintOk":true,"lintStatus":1,"translateRefuses":null}
```
`type_assertion.ts` (`o.n = x as number` into a field nothing in its file read) was admitted by lever 4 (lint exit 0); it is
re-cut to the shape still refused, the unit reading the field back (`return o.n + 1`). The full 251 were not run (about 2.5 h
at the load of the day, 6 fixtures in 4 min).

## 4. Measure

### 4a. The hard ids, one.py before / after (`-one.py`, on blobless checkouts of each instance's `commit`)
The brief's two ids, the ten of cause other-verdict on hard-all-f2ddb887d4, and the truth units the levers admit:

| id | before (cc324c1c28) | after (9e85fae65f) |
|---|---|---|
| n8n#41825~h3 | ASK (B ASK) callback-undriven: on 2 input(s) a function the unit handed out could  | ASK (B ASK) callback-undriven: on 2 input(s) a function the unit handed out could  |
| three.js#34309~h3 | WITNESS (B WITNESS)  | WITNESS (B WITNESS)  |
| Checkmate#3979~h2 | ASK (B ASK)  | ASK (B ASK)  |
| cline#13974~h1 | PASS-bounded (B PASS-bounded) no input completes line 256 ('const hasConfiguredProviders = remoteCon | PASS-bounded (B PASS-bounded) no input completes line 256 ('const hasConfiguredProviders = remoteCon |
| gemini-cli#26338~h1 | ASK (B ASK)  | ASK (B ASK)  |
| typescript-go#4185~h3 | ASK (B ASK) no input reached the body: every one of the 30 inputs threw at a guard | ASK (B ASK) no input reached the body: every one of the 30 inputs threw at a guard |
| typescript-go#4642~h3 | WITNESS (B WITNESS)  | WITNESS (B WITNESS)  |
| n8n#41805~h2 | WITNESS (B WITNESS)  | WITNESS (B WITNESS)  |
| n8n#42024~h3 | ASK (B ASK) spin-bound: lane B passed its CPU-time bound of 120 s per unit (--unit | ASK (B ASK) spin-bound: lane B passed its CPU-time bound of 120 s per unit (--unit |
| n8n#42216~h3 | ASK (B WITNESS) interface: parameter 2 default true became false; no adapter declared: | ASK (B WITNESS) interface: parameter 2 default true became false; no adapter declared: |
| n8n#42766~h1 | ASK (B ASK)  | ASK (B ASK)  |
| n8n#41972~h2 | PASS-bounded (B PASS-bounded) no input completes line 115 ('await this.binaryDataService'): 5 input( | PASS-bounded (B PASS-bounded) no input completes line 115 ('await this.binaryDataService'): 5 input( |
| n8n#42311~h3 | WITNESS (B WITNESS)  | WITNESS (B WITNESS)  |
| cline#13583~h3 | WITNESS (B WITNESS)  | WITNESS (B WITNESS)  |

**No hard id changes verdict.** Where each stops now:
- n8n#41825~h3: the truth unit is new code (`createEnforceLimitsMiddleware`, callback-form), not a key-order unit; lever 1-2 admit the test file's `activateApp(WithSettings)`.
- three.js#34309~h3: untyped-js first (w9cl's class); its for-in key-order is behind it.
- Checkmate#3979~h2 `buildWorker`: lane A admits it now (local census below); the verdict stays lane B's ASK (`parent budget: more than 50 timers fired` in the ledger).
- n8n#41972~h2 `storeInbound`, n8n#42311~h3 `handleStopExecution`: admitted by lane A now; verdicts unchanged (PASS-bounded, WITNESS).
- cline#13583~h3 `executeRunInternal`: moves to read-after-call.
- the other-verdict ids are loader / budget / interface causes (cline#13974 scope, gemini-cli#26338 missing generated module, typescript-go#4185 prelude, n8n#41805~h2 / n8n#42216 CommonJS wrapper, n8n#42024 spin-bound), or a construct these levers do not read: typescript-go#4642 (`this.toPath!` to a same-file constructor, section 9), n8n#42766 (`Object.keys` of a held record).
- one.py's verdicts differ from the ledger's on some ids (it runs the PR head against the mutant, not the harness's records).

### 4b. The census after (the local sample)
The records census is frozen data, so the after-count is the re-lint of the units the hard PR records list for the 20 PRs
checked out here (289 TypeScript function units; JavaScript units left out), at cc324c1c28 and at the final code
(`-census_local.mjs`, `-census_delta.py`), verbatim:
```
units 289; admitted 120 -> 127
| rule | first | alone | at all |
|---|---|---|---|
| freeze | 35 -> 35 | 35 -> 35 | 35 -> 35 |
| type-assertion | 34 -> 32 | 32 -> 30 | 34 -> 32 |
| unresolved-module | 18 -> 19 | 8 -> 9 | 26 -> 26 |
| key-order | 16 -> 9 | 14 -> 8 | 16 -> 9 |
| definite-assignment | 6 -> 6 | 4 -> 4 | 10 -> 10 |
| ts-strict | 6 -> 6 | 5 -> 5 | 9 -> 9 |
| prototype | 8 -> 8 | 8 -> 8 | 8 -> 8 |
| read-after-call | 7 -> 8 | 7 -> 8 | 8 -> 9 |
| async | 6 -> 6 | 5 -> 5 | 7 -> 7 |
| promise-all-order | 7 -> 7 | 7 -> 7 | 7 -> 7 |
| promise-pending | 0 -> 0 | 0 -> 0 | 5 -> 5 |

units whose rules changed:
- bluewave-labs__Checkmate#3979 `buildWorker`: ['key-order'] -> ADMITTED
- cline__cline#13583 `SessionRuntime.executeRunInternal`: ['key-order'] -> ['read-after-call']
- cline__cline#13652 `createLocalHubScheduleRuntimeHandlers`: ['key-order'] -> ADMITTED
- cline__cline#14078 `CloudSessionManager.applyQueueSnapshot`: ['type-assertion'] -> ADMITTED
- cline__cline#14078 `CloudSessionManager.performTransportRehydration`: ['type-assertion'] -> ['key-order']
- n8n-io__n8n#41805 `describe('N8nSandboxFilesystem')#1`: ['key-order', 'unresolved-module'] -> ['unresolved-module']
- n8n-io__n8n#41825 `activateApp`: ['key-order'] -> ADMITTED
- n8n-io__n8n#41825 `activateAppWithSettings`: ['key-order'] -> ADMITTED
- n8n-io__n8n#41972 `AgentChatAttachmentService.storeInbound`: ['key-order'] -> ADMITTED
- n8n-io__n8n#42311 `ExecutionStopService.handleStopExecution`: ['key-order'] -> ADMITTED
```
Seven units admitted (120 -> 127), key-order first 16 -> 9 and alone 14 -> 8, type-assertion first 34 -> 32.

### 4c. The quick set at MOVE
`bash /root/runs/quick-branch.sh w9cu3 <tree> 9e85fae65f`, started by a gate at 10:22 (load 25.8, 52 GB free), verbatim:
```
quick-w9cu3-9e85fae65f-1 exit 0: 9e85fae65f M rendered 19 of 20 (95.0 %), record 17 of 20, completed 20 of 20, wall 58.3 min
- against quick-c8eb6a1eef-lead-1: comment set DIFFERS (5 of 27 instances equal; differ: sveltejs__svelte#18661, sveltejs__svelte#18661~m2, sveltejs__svelte#18661~m3, bluewave-labs__Checkmate#3718, bluewave-labs__Checkmate#3718~c1, bluewave-labs__Checkmate#3718~m1, bluewave-labs__Checkmate#3718~m2, bluewave-labs__Checkmate#3718~m3, facebook__react#37104~m2, facebook__react#37104~m3, mrdoob__three.
Raw: quick-w9cu3-9e85fae65f-1 completed 20, record 17, rendered 19; quick-c8eb6a1eef-lead-1 completed 17, record 17, rendered 19. Outcome differs on the intersection: none.
exit 0
```
Against the shared head's own quick run (`python3 -I /root/runs/gate-decide.py quick-w9cu3-9e85fae65f-1 quick-integrate-1-cc324c1c28-1`):
```
quick: MOVE: outcomes equal on the intersection, M precision 0.6333 vs base 0.6333, comment sets differ (19 neither)
MOVE (slice stage skipped: no base in /root/runs/s75q-base.txt)
```
**MOVE.** Cost: lean's CPU over the 20 sides is 2,338 s against the base's 1,691 s (react#37104~m1-m3 234-271 s against 195-243 s;
three.js#35267~m1-m2 265-282 s against 179 s). Coverage on those sides is the same in both runs, and the machine's load
went from 25 to 75 during this run. The lint of two files, timed back to back on the two trees, gives the same cost:
three.js `PointShadowNode.js` 6.3 s / 6.1 s user, cline `cloud-sessions.ts` (2,000 lines, warm) 7.8 s / 7.5 s. So I read the
difference as the load's, but these runs do not prove it: a quick run at a quiet load would.

## 5. What did not run, what is next
- The full escapes section (251 fixtures): only the 6 of the touched rules (above).
- The dev re-lint at 3,872 units (w9cu2's section 7 command) was not run: disk fell from 93 GB to 55 GB free during the lane from the machine's other runs.
- Next, by the census: key-order's largest sub-case (an own object whose type an `unknown` slot reaches, where the unit stores a built record: cline#14078; conservative and right as it stands, a precision lever on `typeReaches`); a choice of two orders that is no plain test; the throw channel (section 9); type-assertion's field the file reads and held spread sources.
