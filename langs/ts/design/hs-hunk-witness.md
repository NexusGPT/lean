# A decision per hunk of a witnessed unit (lane hs-hunk-witness)

## The class

A pull request changes a function at one place on purpose and, at another place of the same function, changes its
behaviour once more (a bug beside the intended change). Lane B compares the parent with the head. On an input where both
places change what the unit does, the difference is attributed to one hunk (exec/run.mjs attributionFor: the hunk that
holds the site, else the first hunk the input ran whose reversion changes the site), so the second change has no
witness of its own and no finding stands on its lines. The first hunk's witness is the pull request's own comment
already (`repeat-of-pr-comment`), and the second change is not reported at all.

Hard set, final run final-hard-w9g55: six misses of nineteen are of this class (`witness/edit-not-a-cause`:
Checkmate#3398~h3, cline#13974~h1, cline#14501~h2, n8n#42117~h2, svelte#17728~h1, svelte#18330~h3).

## Census (before the rule)

Machine 2, `python3 -I census_ab.py /root/da-bench/hour/final-hard-w9g55` (lane folder measure/scripts): the bench's
cause stage runs, per hunk of a witnessed unit, lean with only that hunk differing (the A run): exactly the decision this
lane adds to lean.

| hard set, final-hard-w9g55 | count |
|---|---|
| WITNESS rows / with >= 2 hunks | 278 / 114 |
| hunks in those 114 units | 402 |
| hunks with no kept witness (`where.hunk`) | 215, in 88 units |
| of those, the per-hunk run is WITNESS / PASS-bounded | 127 / 78 |

Real code, the 38 pull requests of the lead's coverage run (cov-w9g59, hunks = `git diff -U0` inside the unit's head
lines, comment and blank hunks included): 2359 changed units with a row, 342 with two hunks or more, 101 of them
WITNESS; those hold 510 hunks, 377 with no witness, in 87 units (uncovered hunks per unit: 0: 14, 1: 13, 2: 38, 3: 6,
4: 6, 5+: 24). 217 multi-hunk units were never run (`skipped:budget`): the rule must not take the budget from them.

## The rule

pr.mjs, `hunkPass`, `saveOrHold`, exec/hunk-pairs.mjs. A WITNESS row of lane B (a checked unit's or a lint-refused unit's) whose run's record of its hunks (`certificate.lanes.B.bound.hunks`,
design/w9cw-hunk-witnesses.md) leaves a hunk without a witness waits until every unit of the run is done. Then, for each
such hunk H whose two texts differ past comments and blanks (`openHunks`), at most `HUNK_PAIRS` (4) per unit: lane B runs
the head with H put back to its parent text (`revertedHead`, the other hunks as in the head) against the head, within
`HUNK_PAIR_SHARE` (0.5) of the unit's seconds. A difference there needs H: the witness the row keeps from that run
(`pickWitness`: of those whose reverted side did not fail to resolve a name, `brokenRevert`, one whose candidate line lies in H, else the first; none: the pair is `needed`) is added to the row's `witnesses` with
`where.hunk = { lines, before?, by: 'reversion', pair: 'hunk' }`; its `where.parent` is the head without H, its
`where.candidate` the head, its input its own. `where.lines.parent` is kept only inside H (mapped to the parent's lines);
elsewhere the reverted head's lines are the head's and are dropped. The run's hunk record marks H `witness` by
`hunk pair`; the row's `hunkPairs` names every pair (lines, verdict, input or reason).

Budget: under a time budget no pair starts once the run's clock is past it; with none, no pair starts that could end
past the worker's deadline. The pairs never run before a unit not yet reached.

LEAN_BREAK=hs-hunk-witness: no hunk pass, as before.

## Pairs

- `hunk_pair_masked`: total changes the unit price (line 8, every order) and the bulk fee's bound (line 13, `> 10` to
  `>= 10`, an order of ten). Lane B's input 0 is an order of ten (21 against 35), attributed to the price by reversion
  at the site; the fee's hunk had none. With the rule: the fee's pair witnesses the order of ten (head without the hunk
  31, head 35) at hunk 13. Under the break: no hunk-pair witness (red, measured).
- `hunk_pair_refused`: the masked pair in a unit the lint refuses (`this: unknown`, rule this-param): lane B runs in
  pr.mjs's refused branch (runPair), the branch svelte#17728~h1's unit takes. The first commit (cb8e71419f) held only the
  checked branch's rows: red there (no hunk-pair witness, measured), green with both branches held (`saveOrHold`).
- `hunk_pair_needed`: the pull request declares `const rate = 3` (line 8) and uses it (line 14). The declaration's pair
  differs only by a ReferenceError the head does not throw (the hunk is needed by the other, not a behaviour change of
  its own: `brokenRevert`, the reading exec/run.mjs causeByReversion gives such a reversion): no finding, pair verdict
  `needed`. Red on b439852132 (the pass kept the ReferenceError as a finding on line 8, as it did on the bench for
  react#37076~h1 hunk 135-144 and three.js#34532~h1 hunk 153), green with the guard.
- `hunk_pair_needed_trace`: the declaration (`const scale = 2`, line 8) is first used as a sink call's argument (line
  12): the reverted head throws before the call, so the pair's first difference is the call (a trace event) and the
  ReferenceError is only in the reverted side's outcome. The guard reads each side's whole observation (`w.parent`,
  `w.candidate`), not the first difference. Red on d70e3e72dd (the bench kept such a finding: three.js#34532~h1 hunk 153,
  `let morphAttributesCount = 0`, run fb-hs-hunk-witness-d70e3e72dd-234939), green now.
- `hunk_pair_inert`: the fee's test written the other way round (`10 < o.qty`): its pair is PASS-bounded ("the records
  agree on the 25 input(s) that complete line 13") and the row keeps no second finding.

## For the checker (not edited here)

d3 harness/da/record.py anchors a witness at its hunk when `where.hunk.by` is in ANCHORED_BY; `reversion` is. A hunk-pair
witness's parent side is the head without the hunk, not the merge base: `where.hunk.pair == 'hunk'` says so, and a
comment that quotes the parent outcome of such a witness should say "without this change" rather than "before".

## Measured (2026-11-12/13, the lane's final.md has every command)

- bench.sh on the six (acfb412117, run fb-hs-hunk-witness-acfb412117-001031): svelte#17728~h1 wrong-line -> hit (the
  hunk pair at the planted line 220: the head defines `event.currentTarget` where the head without the planted `<`
  returns first; read by hand). The other five do not move, and not through this rule: Checkmate#3398~h3's pair runs and
  is PASS-bounded (every input throws before line 100; no client install on the bench), and the planted lines of
  cline#13974~h1, cline#14501~h2, n8n#42117~h2 and svelte#18330~h3 are not reached even with the planted hunk alone (the
  unit check of the candidate is PASS-bounded on each): reach.
- bench.sh on 8 hits whose units leave hunks open (run fb-hs-hunk-witness-acfb412117-001034): 8 of 8 hits both ways, no
  LOST; 6 hunk-pair witnesses, all read and true. Two false ones on b439852132/d70e3e72dd (a declaration's hunk put back
  alone: ReferenceError) led to `brokenRevert` and its two pairs.
- cov.sh on six of the 38 real pull requests (two rounds): against the candidate's own run GAIN 0, LOST 0, moved 0; two
  hunk-pair witnesses, both true (three.js#34969 hunk 302, n8n#42311's new describe block). Checkmate#3979 sat at its
  time budget, so its pass did not run (by design).
- Cost on the six: CPU 805 -> 1089 s in all (+35 %), every pull request far under its 2400 s budget.
- unit1.sh all / easy: 0 verdicts differ (the rule is in pr.mjs; the unit check runs check.mjs alone).
