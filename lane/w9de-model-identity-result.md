# w9de-model-identity: result

Branch `lane/w9de-model-identity` on the shared head cc324c1c28 (unchanged during the lane). Code commits 5b5a6bf01c,
3bb6113ed8. Design note `langs/ts/design/model-identity.md`.

## 1. Census (before)

Known findings (`conformance/known-findings.json` at cc324c1c28, 101 entries):

| class | entries | units |
|---|---|---|
| array identity (`b === a` after a copy reads true) | 9 | 9 (array_copy_identity spreadSame, sliceSame, concatSame, bothCopied; array_copies_identity spreadIdA, concatIdA, concatIdS, concatEmptyIdA, copiesBothA) |
| aliased arguments (one object at two places of the input) | 1 | 1 (heap_enumerated/writeThenRead) |
| signed zero / 2^53 / value (other lanes) | 87 / 3 / 1 | |

In the last full run (`/root/runs/int3-conf/model.json`: 729 executable, 98 disagree, 387 (input, side) rows) the
array-identity class held 9 of the 98 disagreeing units (9%) and 220 of the 387 rows (57%); aliased arguments held 1
unit and 1 row. Together: 10 units (10%), 221 rows (57%).

Identity slots in the suite's pairs (script `/root/da-bench/w9de/work/slots.mjs`): 43 `===`-family tests in 8 pairs
(after the lane: 16 decided identical, 19 decided distinct, 8 undecided), and Object.is/includes/indexOf of an object
only in heap_enumerated/length outside the new pairs. Before the lane, `[copy].includes(a)`, `indexOf` and `Object.is`
over objects had no identity guard at all.

## 2. The mechanism (files)

- `langs/ts/translate/identity.mjs` (new): the origins reading. An operand's origin: a parameter never rebound (direct or
  through names bound once to it), `this`, or an allocation of the unit (literal, built-in `new`, a program class's
  `new` that returns nothing and extends nothing, structuredClone, the library table's fresh arrays, a rest parameter),
  `Object.assign`'s target, the receiver of sort/reverse/fill/copyWithin/Map.set/Set.add. Same origin: identical;
  an allocation against any other origin: distinct; else undecided.
- `langs/ts/translate/translate.mjs`: `identityTest` (`===`, `!==`, `==`, `!=` on two objects, Object.is of two
  objects) and `identitySearch` (array includes/indexOf/lastIndexOf of an object): decided -> `true`/`false`/the index
  (operands still evaluated when more than a name); undecided -> one uninterpreted `ext_identical_<A>_<B>`, a search being
  `exists i :: identical(xs[i], x)` (indexOf/lastIndexOf through FindIndex), so `xs.includes(b)` and
  `xs.some((x) => x === b)` are one term. The datatype encoding is unchanged (see the note for why).
- `langs/ts/translate/heap.mjs` (`refCompare`): an undecided Object.is or search slot of an object is exposed to the
  identity guard like `===` (a copy and its source are one value, so an uninterpreted test over values is not
  identity); a decided one is exact and not exposed.
- `langs/ts/conformance/bridge.mjs` (`sharedWritten`) and `langs/ts/conformance/pair.mjs` (`prepare`): an input where
  an object a parameter the value reading writes reaches is also reached at another place is outside the value
  reading's domain, never two trees. The heap core's inputs keep their sharing as before.
- `langs/ts/tests/break.mjs`: `model-identity` registered. `langs/ts/tests/model-identity.mjs` + two rows in
  `tests/run.mjs` (`model-identity`, `model-identity-break`).
- `langs/ts/conformance/known-findings.json`: the 10 entries retired, reason in `about`.

## 3. Red then green

- `node tests/model-identity.mjs`: `all ok`, exit 0. `--break`: `15 FAILED`, exit 1 (every translation check, the
  guard check, and both conformance checks of identity_alias: readAfterWrite `1 disagree, 0 outside` under the break,
  `0 disagree, 1 outside (one object at two places)` with the mechanism).
- Pair `identity_copy` (exit 0, 22 rows PASS): lane A same_after_spread, same_after_slice, other_after_from,
  assigned_copy, sorted_in_place, two_copies withheld; is_after_concat, finds_copy, place_of_copy not proved; break rows
  `break model-identity: Equal_is_after_concat / Equal_finds_copy / Equal_place_of_copy flips to proved (a false
  PASS-proved without the mechanism) | PASS | proved under LEAN_BREAK=model-identity: the mechanism is what refuses it`;
  lane B WITNESS on all 9 units.
- Pair `identity_alias` (exit 0, 13 rows PASS): read_after_write, read_after_push (aliasable input), same_leaf withheld;
  holds, place_of not proved (withheld by the new guard slot); lane B WITNESS on all 5; heaps 2 and 7 distinct graphs.
  Its alias break is the conformance check in tests/model-identity.mjs (a lane-A break row cannot be built honestly:
  an identity test against a content test is not provable even under the contents reading).
- `tests/opaque-unit.mjs --break`: exit 1.

False proofs removed: the three identity_copy units above (Object.is, includes, indexOf over a copy prove under the
contents reading; Node differs). No suite pair carried such a unit before.

## 4. Lane A verdicts on the suite's pairs

Every pair side translated on the shared head and on the lane (`/root/da-bench/w9de/work/trdiff.sh`): the Dafny text
differs in 3 existing pairs only (array_copies_identity, array_copy_identity, heap_enumerated; every other pair's text
is identical, refusals included). Those three through `tests/run.mjs --pair`: exit 0, every row PASS, all lane A
verdicts as recorded (array_copies_identity 4 proved, 10 not proved; array_copy_identity 1 proved, 5 not proved;
heap_enumerated write_then_read withheld, length not proved, total proved). No verdict moved.

## 5. The conformance step, all 515 pairs

Run at `--jobs 1` (stopped at the 2 h tool limit after 464 pairs, the other 51 run into the same work dir;
`/root/da-bench/w9de/work/aggregate.mjs` applies run.mjs's own rules to all 515 result.json; the last 51's own summary:
`NO NEW FINDING`):

| | int3-conf (before) | lane |
|---|---|---|
| executable units | 729 | 740 (new pairs included) |
| disagreeing units | 98 | 88 |
| (input, side) rows | 387 | 166 |
| cause `value` rows | 222 | 2 (small_forms/build, known) |
| aliased-arguments rows | 1 | 0 |
| NEW disagreeing units / couplings | | 0 / 0 |

Known entries not seen: the 10 retired ones, and 3 signed-zero entries of conditional_expressions (note, plain, noted)
that are stale at the base: the pair's parent is refused by the translator (key-order) on cc324c1c28 too, so the pair is
skipped there as here; left for the number lane, whose class they are.

## 6. Hard ids

The last completed wide run (hard-all-f2ddb887d4, 99 instances) has no PASS-proved lean row (verdicts: 7718 ASK,
225 WITNESS, 216 NEW, 50 PASS-bounded, 24 REFUSE, 6 PASS-typed): no proof involves a copy or an alias, and witnesses
come from lane B (Node), which this lane does not touch. `$ref` sharing appears in almost every witness rendering, so it
selects nothing. Three ids whose witnessed unit builds a copy or spread, `one.py` (copied to
`/root/da-bench/w9de/work/scripts/one.py`, own blobless checkouts), before (shared head) / after (lane):

| id | before | after |
|---|---|---|
| sveltejs__svelte#18326~h2 (flatten) | WITNESS 34.3 s | WITNESS 29.4 s |
| sveltejs__svelte#18641~h3 (build_spread_object) | WITNESS 40.6 s | WITNESS 47.4 s |
| mrdoob__three.js#34532~h1 (mergeGeometries) | WITNESS 35.2 s | WITNESS 35.7 s |

## 7. Quick set

`bash /root/runs/quick-branch.sh w9de-model-identity <tree> 3bb6113ed8` (started at load 29; the script runs
`--jobs 4 --no-lock`), run `quick-w9de-model-identity-3bb6113ed8-1`, wall 40.7 min, exit 0:

- `3bb6113ed8 M rendered 19 of 20 (95.0 %), record 17 of 20, completed 20 of 20` against the base `quick-c8eb6a1eef-lead-1`
  (rendered 19 of 20, record 17 of 20, completed 17 of 20). On the 17 mutants both completed: 17 record, 17 rendered
  each; `Outcome differs on the intersection: none`. Determinism 27 of 27 byte-equal; no timeouts, no failed mutant.
- The comment set differs from c8eb6a1eef on 22 of 27 instances. That base is several merges older than cc324c1c28
  and there is no quick run on cc324c1c28, so this run cannot attribute the differences. This lane changes only the
  value reading's identity tests, which the 3-pair translation diff above bounds.

Measured impact, honestly stated: the conformance step (10 known units retired, the `value` cause from 222 rows to 2,
0 NEW) and three false PASS-proved lemmas the contents reading gave (identity_copy). It does not move the quick set's
M numbers or any hard id: none of their proofs or witnesses runs through an identity slot of the value reading.
