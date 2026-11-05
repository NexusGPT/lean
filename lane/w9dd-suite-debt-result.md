# w9dd-suite-debt: the checks of lean's suite that fail on the shared head cc324c1c28

Each failing row of `/root/runs/int3-suite.log` (14) was run alone (JOBS=1, `nice -n 15`, TMPDIR under
`/root/da-bench/w9dd/work`), classified, and fixed at its mechanism or re-cut to the property it meant. Nothing was
deleted or loosened. Logs: `/root/da-bench/w9dd/work/logs/` (`head.*` the head alone, `fix*` after).

## The table

| row (suite) | class | cause | fix | where |
| --- | --- | --- | --- | --- |
| conditional_expressions: theorem generated | defect | `paramReadsOrder` counted every method call on a same-file callee's parameter as a key-order reader: `attach(xs, ..)` doing `xs.push(r)` made the caller's built list refused key-order, so the whole file failed | a built-in container method (array, Map, Set) on the parameter or a field path of it, handed no function and answering a value that holds no record, reads no order; a callback or an answer holding a record still reads. Break `param-container-order` | `translate/translate.mjs` paramReadsOrder `containerOnly` |
| differential pattern_defaults: 3 inputs | defect | same family: `const { limit = 10, step = 1, strict } = o` counted as a reader, so the caller's literal was wrapped in `ext_key_order_*`, a bodiless function Dafny cannot compile | a destructuring of the parameter into names whose values hold no record (no rest) is the field reads it is. Break `param-pattern-order` | paramReadsOrder `patternOnly` |
| opaque_copied_argument: theorem generated | defect | the result of any same-file call handed to the outside was refused key-order, even `principalOf(p)` returning `p` (or `{ ...p }`) | `calleeReturnOrder`: when every return of the callee hands back a parameter, a path of named fields of one, or a single-spread copy, the order is the caller's argument's (own as itself, a built literal with its order). A callee that builds, reorders, rebinds the parameter or lacks the argument keeps the refusal (`sameFileResult` stays refused). Break `callee-return-order` | `translate.mjs` calleeReturnOrder, partOrder (the property-access branch now shares it) |
| search_boundary: lane B refKey WITNESS; search refKey WITNESS (source search) | defect | w9bm (64c83316bc, found by bisect) made the search meet `kind === "user"` early; every branch target was then reached on inputs where the sides agree, and the search stopped before the id's boundaries. Each side's T and F were reached, but no target asked for an input on which the two sides answer the changed condition differently | split targets: a condition whose own text changed on both sides of one hunk is a target `X:<pk>\|<ck>` reached when the two sides answer it differently (reach, then infect). A change that turns either side's outcome of an unreached split moves (its leaf is not inert). Break `search-split-target` (lane B row in the pair's `break`, tests/lib-break.mjs) | `exec/search.mjs` searchPlan splits/withSplits, searchInputs splitMoved; `exec/run.mjs` hitsOf |
| search-inputs (tests/search-inputs.mjs) | defect | the search_boundary witness above | same fix | as above |
| cex_record_field: lane B PASS-bounded; counterexample WITNESS | drifted | since w9bm the search meets the candidate's equality gate and finds 'vip-0001' itself: lane B WITNESS (source search), so the counterexample route never ran | re-cut: `b` WITNESS, plus `search` rows (off PASS-bounded, on WITNESS) recording both facts; the counterexample row runs with the search off (`search: false`, LEAN_SEARCH=0), so its WITNESS can only be the replayed counterexample (value, source, replay checked as before; breaks cex-replay, cex-replay-by-index still refused) | `tests/run.mjs` counterexample `accept`; the two expect.json |
| cex_string_literal: same two rows | drifted | same ('admin/debug') | same | same |
| opaque_for_in: break opaque-drop-read flips | drifted (break) | w1a (d8918a43b5) made drop-read take "the first scalar read"; upstream's change reaches the step through `o2`, a map, so the break dropped the counter `n` (0 on both sides) and nothing flipped (failing on every head of the lead's bisect) | drop-read drops a value the step only reads: the first scalar it does not also write, else the first value it does not write, else the old rule. That is how tests/opaque-statements.mjs already states it ("its read-only values first"). All 25 drop-read pairs and opaque-statements --break still flip | `translate/opaque.mjs` opaqueForm |
| opaque_read_after_call: break handle-write flips | drifted (break) | since w8c a write through an object the world may hold is also a `store_<T>` transition (`world-write`), so with handle-write alone off the world still takes the write | the row lists `handle-write,world-write` (tests/break.mjs: every guard off, the false proof shows) | the pair's expect.json |
| w1h-breaks (tests/w1h-new-units.mjs --break: 3 runs wrong) | drifted (collision) | f5d944bacc (new-unit tests stages C, D) wrote exec/new-test.mjs's pair over the w1h pair `new_unit_test`'s expect.json; the w1h breaks pr-tests, closed-test, platform-gap had no row left to turn | the w1h pair under its own name `new_unit_pr_tests` (its candidate, six rows, its test files); `new_unit_test` stays the new-test lane's (2 rows) | tests/pairs/new_unit_pr_tests, tests/w1h-new-units.mjs, design/w1h-new-units.md |
| pr intake (fixtures/pr-intake/test.mjs:169) | drifted (two) | (1) the fixture's refused unit used `var`, which lean reads since w9cn2; (2) preview's pin check (`checkPin`, pr.mjs) spawns `z3 --version`, which the audit counted as a lane | (1) the unit rests on `eval` (dynamic-eval: code built from a string, outside every static reading, so the fixture cannot drift again); lane B WITNESS kept. (2) the audit takes a tool's exact `[--version]` argv as no lane process; any other spawn still stops | tests/fixtures/pr-intake/{base,head}/refused.ts, test.mjs, preview-audit.mjs |
| opaque-unit --break | no defect | PASS in int3 and the three earlier suite logs: its detail line is the red output itself ("FAIL step line …"), which a FAIL grep picked up | none: `tests/opaque-unit.mjs --break` exits 1 alone | |

Red first: each mechanism has a registered `LEAN_BREAK` name (tests/break.mjs) and checks that go red without it:
- under `param-container-order`, `conditional_expressions` loses its theorem (exit 1);
- under `callee-return-order`, `opaque_copied_argument` loses its theorem (exit 1);
- under `param-pattern-order`, the differential pattern_defaults goes red (`ext_key_order` has no body);
- `tests/handed-key-order.mjs` now has 24 rows: `destructured`, `restPattern`, `attached`, `listed`, `passThrough`, `passThroughBuilt`, plus each lever switched off for its rows, which must then turn;
- under `search-split-target`, refKey is PASS-bounded (tests/lib-break.mjs, 1 row PASS).

## Checks green alone (after)

conditional_expressions, opaque_copied_argument, handed_key_order_callee, cex_record_field, cex_string_literal,
search_boundary, opaque_read_after_call, the 25 opaque drop-read pairs, new_unit_test, new_unit_pr_tests: all exit 0.
tests/search-inputs.mjs 16 checks pass; tests/w1h-new-units.mjs --break 9/9 ok; pr-intake test exit 0;
differential pattern_defaults same answers (scripts/diff-row.mjs); handed-key-order 24 rows; opaque-statements 243
rows (and --break red); opaque-calls 116/116; opaque-unit ok, --break exit 1.

## Whole suite and quick set

**The whole suite did not complete on this tree.** Load-gated by `suite-when.sh` (start only at a one-minute
load under 20): the first two-hour window never saw it under 20 (peak 163). The second started it at 12:44 (load
18.0, tree d810956d3d, after the merge of the shared head d2745a81c6). The load then rose to about 85, and the run
was stopped at the harness's two-hour cap after 74 minutes. The suite prints its table only at the end, so there is
no failing list from it. What stands instead: every one of the 14 rows run alone and green on the merged tree (below),
and the opaque-unit row needing no change. The lead's next suite run on this branch gives the list; the expectation is
the 14 known rows gone, nothing added.

Rerun after merging d2745a81c6 (w9di, w3e: exec/search.mjs, exec/run.mjs and tests/break.mjs merged; break.mjs
conflict resolved in my names' block, both sides kept): search_boundary, cex_record_field, cex_string_literal,
text_lookup_meet (w9di's), conditional_expressions, opaque_copied_argument, opaque_for_in, opaque_read_after_call
exit 0; tests/search-inputs.mjs and tests/handed-key-order.mjs exit 0.

Quick set (`bash /root/runs/quick-branch.sh w9dd-suite-debt <tree> f1a9419264`, started at load 29.9):
`f1a9419264 M rendered 19 of 20 (95.0 %), record 17 of 20, completed 20 of 20`. The comment set's sha256
(359ea00c…02dc) is byte-equal to the shared head's own quick run, `quick-integrate-1-cc324c1c28-1` (cc324c1c28:
rendered 19, record 17, completed 20). Against the script's base c8eb6a1eef: 17 of 17 equal on the intersection,
no outcome difference. So the quick set does not move (no regression and no gain there). The rows fixed here are
suite properties (proofs refused whole files, breaks no longer flipping, a search stopping early); none of them sits
on a quick-set mutant.

CPU: summed lean side cpu_s was 2398 s against the head run's 1691 s (1.42x), close to uniform over all sides
(about 2x on the small ones), in a run whose load peaked at 62.7 (the head's run was at lower load, wall 20.8 min
against 56.9). The split target's own cost, measured A/B on lane B units back to back (`scripts/cpu-ab.sh`, two
reps): 0.47 to 0.54 s CPU per unit on both trees, including the three of twelve sampled PASS-bounded units where
the search now runs to its input bound (30 tries) instead of stopping at "every target branch reached by the
draws". Verdicts were equal on all twelve.

## Notes

- The pr.mjs pin probe in preview is a property of pr.mjs (not mine to touch); the audit's re-cut keeps "no lane
  process" exact, the version probe not being one.
- The split target costs search time on a unit whose changed condition cannot split (an equivalent rewrite): the search
  then runs to its input bound (n) or its CPU share, never past them.
