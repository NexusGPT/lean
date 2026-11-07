# hs-host2: a rendered unit's hunks with no witness get re-render sequences, and a sequence's witness is its hunk's (2026-11-07)

## The gap

A pull request changes a component in several hunks. When one hunk shows at the first render (a new hook request, a
new element), every draw differs there: lane B holds those witnesses (up to the sites' cap) and returns WITNESS
(exec/run.mjs runPairOnce, `if (diffs.length) return { verdict: 'WITNESS' ...}`). The re-render sequences (runSequences:
fire a handler, settle the effects, render again) run only when no draw differed (`if (sawJsx && sequenceDepth > 0)`
comes after that return), and the input and world searches skip a rendered unit (`!sawJsx`). So a hunk whose difference
shows only after a handler or an effect (a condition on a state a submit sets, an element the second render shows) is
never observed, whatever lane w9ey's per-hunk objective (design/w9ey-hunk-sites.md: `hunksLeft()`) says is left.

The checker places each lean witness at the hunk lean attributes it to (da/record.py `hunk_anchor`, `where.hunk`); a
mutant whose own hunk has no witness gets only the pull request's records, which the PR instance holds as well.
Checkmate#3185~h3 (merge base vs the mutant): 8 draw witnesses at the PR's hunks 34, 40, 87-99; the mutant's line 257
(`Object.keys(errors).length >= 0` in the JSX) unobserved; ledger `witness/wrong-line` (comment at 34/40/86).

Running the sequences alone does not close it: a path's first differing step is a difference the first render's hunks
already explain (the trace and the tree differ at every step), so the plain sequences' witness (the first differing
step, with no site) names no hunk.

## The rule (exec/run.mjs)

1. **The sequences run past the draws' witnesses while a hunk has none** (runPairOnce, the hunk sequences, before the
   bound is written): a rendered unit (`sawJsx`) with witnesses, a hunk plan and `hunksLeft()` runs the re-render
   sequences from the draws that rendered (`sequenceFrom`, lane hs-host's rule, now shared with the plain sequence
   stage), at the same depth and breadth, within what is left of REACH_CEILING of the worker's CPU: an input's walk
   starts, and each path runs, only while the room left holds that path's runs at a draw's measured CPU each (lane
   w9fd's `fits` read per path, `fitsPath`). LEAN_BREAK=hs-host2-hunk-sequences: none, as before.
2. **A sequence's witness is its hunk's** (runSequences `reverted`): each path runs on the parent, on the candidate, and
   on the candidate with one hunk put back to the parent's text for each hunk with no witness yet (`revertedText`, the
   `.lean_hunk_<id>_` virtual sibling the loader serves from memory: lane w9cw's aside mount, the cause stage's A run
   inside lean). A step where the parent and the candidate differ and the reverted candidate differs from the candidate
   is that hunk's witness: the sides differ there, and the hunk alone changes the candidate's observation there. The
   walk goes on past a differing step (the draws' hunks differ on every path) and ends when every such hunk has its
   witness, at the depth, or at the fit. A reverted side that throws a ReferenceError the candidate does not throw (the
   hunk declares a name others use) says nothing of its hunk at that step; one that cannot load says nothing at all.
   The witness goes through `keepSite` (sites.mjs keepDifference with lane w9ey's hold: past the cap a site is held only
   for a hunk with no witness) with `where.hunk` (`hunkMark`, `by: 'reversion at the site'`, the attribution lane w9cw
   gives a draw's downstream site) and `where.lines` the hunk's own lines on each side (kind `hunk`: a sequence step has
   no statement of its own), so its site key is its hunk's line and `bound.hunks` names it `witness`.
   LEAN_BREAK=hs-host2-sequence-hunks: the sequences past a witness compare the two sides alone (the first differing
   step is their witness, attributed to no hunk).

The record: `bound.hunkSequences` (`goals`, per input the paths walked and the hunks witnessed, a stop or an error).
Past a witness an error in the hunk sequences ends them, never the WITNESS.

Each part reads a shape (a rendered unit, a hunk with no witness, a path's steps, a hunk's reversion), never a
repository, a file or a unit.

## Soundness and cost

- No false WITNESS: the unit's verdict is already WITNESS (the draws'); a hunk sequence witness is a step where the two
  sides' observations differ, run on fresh mounts of the same seed; the reversion only attributes it.
- Cost: per input, per path, two runs plus one per hunk left (at most REVERTED_HUNKS); depth 2, breadth 4 (at most 21
  paths), at most `sequenceInputs` (2) inputs; each path only with room under the ceiling.

## The pair

`tests/pairs/hs_host2_hunk_sequences`: a form whose candidate adds a help line after its button (line 13: every first
render differs there) and keeps its warning when there are no errors (`>= 0`, line 11: equal at the mount, different
after the submit). Read as a pull request (`pr.rows[].siteLines`), the row's witnesses must name line 11.

| tree | `pr ... witnesses name candidate line(s) 11` |
| --- | --- |
| f95c59130e (base) | FAIL (2 witnesses, lines 8 and none) |
| the rule | PASS (3 witnesses, lines 8, none, 11) |
| LEAN_BREAK=hs-host2-hunk-sequences | FAIL |
| LEAN_BREAK=hs-host2-sequence-hunks | FAIL (the sequences' witness has no line) |

## Measured

Locally as the bench's PR run reads the unit (merge base vs the mutant, the oracle's install linked;
lane hs-host2's `measure/scripts/pr-one.py`), Checkmate#3185~h3: the base holds 8 draw witnesses at hunks 34-35, 40,
87-99 and four hunks `reached, no difference`; with the rule every hunk of the unit has a witness, line 257's a sequence
witness (input 4, by reversion at the site).

Through the bench (hour.py --only, checker 08ee907c3f, installs read, the cause stage on), against the int11 and w9ez
ledgers:

| id | int11 | w9ez | 1805432fa4 (`only-hs-host2-1805432fa4-da08ee907c3f-1`, `-2`) | lean CPU s (w9ez / rule) |
| --- | --- | --- | --- | --- |
| Checkmate#3185~h3 | witness/edit-not-a-cause | witness/edit-not-a-cause | **hit** (new comment at [257], distance 0) | 29.2 / 33.5 |
| Checkmate#3398~h3 | witness/edit-not-a-cause | witness/edit-not-a-cause | witness/edit-not-a-cause (no draw renders) | 46.6 / 58.6 |
| gemini-cli#29612~h3 | no-witness/other-verdict | no-witness/other-verdict | no-witness/other-verdict (REFUSE render-impure) | 36.8 / 35.3 |
| Checkmate#3304~h1 | hit | hit | hit | 50.4 / 57.6 |
| Checkmate#3398~h1 | hit | hit | hit | 48.0 / 55.2 |
| Checkmate#3797~h1 | hit | hit | hit | 43.7 / 45.8 |
| cline#13831~h2 | new-code/no-test | new-code/no-test | new-code/no-test | 117.1 / 123.7 |

The second run holds every hit and row of w9ez on a `.tsx`/`.jsx` unit: no hit lost.

## What stays open

- A rendered unit no draw renders (every mount throws at a world answer: Checkmate#3398~h3, the mutant in an effect)
  has no tree to fire a handler on; the hunk sequences need a mount that completes.
- A render that reads the clock inside a `useMemo` callback is refused as impure (gemini-cli#29612~h3): lean's `useMemo`
  holds no slot, React 19 reuses the first render's memo in Strict Mode's second render. Past it, the mutant there
  needs a world answer a sequence's handler consumes (`getStats(...).addedLines === 0`): a world search for rendered
  units.
