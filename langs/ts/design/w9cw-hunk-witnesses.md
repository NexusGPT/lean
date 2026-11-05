# w9cw: every changed hunk of a unit gets its own witness attempt, and the record says per hunk what lean found

Lane w9cw-hunk-witnesses, from the shared head 8a0b7d9b6e with lane w9ci (`design/w9bd-early-exit.md`) merged. Four
mechanisms, each behind a `LEAN_BREAK` name registered in `tests/break.mjs`: `hunk-attribution`, `hunk-objective`,
`hunk-trace-regions`, `hunk-record`. Test: `tests/w9cw-hunk-witnesses.mjs` (`--break`: red). Pairs: `tests/pairs/hunk_exit`,
`hunk_masked`, `hunk_inert`, `hunk_single`.

## The gap

A pull request changes a unit in several places. Lane B's search stops looking once one difference is found; the draws
past it look for further sites within `WITNESS_SHARE` of the unit's time (w8n), and the input search goes on for the
targets no input reached (w9i). Nothing makes the search look for a difference that a particular hunk causes: a hunk
every input reaches and finds equal is no target, and the world search (w9l, w9bd) never ran past a witness. The
checker's cause stage later reverts the hunks one at a time and finds the witness comes from a subset of them in half of
the multi-hunk units (hard set: 21 of 35; the 75-bug slice: 49 of 73; `lane/w9cw-hunk-witnesses-result.md`). Two hard
ids miss because of it: immich#32498~h3 (every input's witness is the pull request's own hunk at line 153, an exit; the
hunk at 227 is behind it) and svelte#18330~h3 (the witness is a trace difference at the pull request's hunks 80-89; the
hunk at 145 differs later in the same trace, and only the first differing event was a site).

## The hunks

`exec/search.mjs changedLines` keeps, beside the changed lines of each side, the **hunks** of its Myers diff: the maximal
runs of edits with no equal line between them, each the lines it holds on each side (`parent`, `candidate`; null where it
only deletes or only inserts) and, on a side it holds no line of, the line it sits before (`before`). `hunkIndex` answers
the hunk of a line on a side. `searchPlan` gives each changed statement its hunks (`reachHunks`, from the statement's own
changed lines), each branch target the hunks its condition or arm holds (`branchHunks`), each value site the hunks of the
changed lines it spans (`valueHunks`), and marks a hunk the unit's (`unit`) when it holds a line of the unit's span on
either side or sits inside it. Nothing reads which hunk is "the edit": the benchmark's planted edit is one hunk among the
pull request's.

While a unit runs (`exec/run.mjs` siteState), the probes note the hunks the run ran, in first-run order: a changed
statement completed (`ranStatement`, the reach probes) or an own value of a changed line computed (`ranValue`, the value
probes, w9bd's `own`). A run **executed** a hunk when an own value of it was computed, or, for a hunk no value site spans,
when a changed statement of it completed. A run is **infected** by a set of hunks when the two sides' sequences of values
at those hunks' sites differ (`infectionIn`, the w9l reading restricted by `valueKeys`).

## 1. hunk-attribution: a difference is attributed to the hunk whose site it shows

A kept witness carries `where.hunk: { id, lines, before?, unit?, by }`:

- `by: site`: the hunk whose lines hold the witness's candidate line (`where.lines.candidate.start`), else its parent line.
- A site in no hunk (a downstream line: a callee's statement, the return a changed value flows to) is attributed by
  **reversion on that input**: the candidate with one hunk put back to the parent's text (`revertedText`) runs on the
  same input (its draw, recipe and world answers; `mountSides` with `files` and `aside`, the file served from memory by
  the loader, `virtualFiles`, since the worker may not write), and the hunk whose reversion changes the candidate's
  observation **at that site** (`fieldDifferences` of the reverted side against the candidate, the site as field and
  candidate statement) is the one the difference needs: the first such in the order the input ran them
  (`by: reversion at the site`); else the first whose reversion changes the observation anywhere (`by: reversion`); else
  the first hunk the input ran. A reversion that leaves the code broken (a ReferenceError the candidate does not throw:
  the hunk declares a name the others use, the cause stage's `needed`) counts only when no other does. An input that
  ran one hunk of the unit needs no reversion. At most `REVERTED_HUNKS` (8) single-side runs per input, once per input
  (`revertedRuns`), only for inputs with a downstream site. This is the cause stage's A run (`harness/cause.py`) on the
  one input that differs, inside lean, so the row's attribution and the stage's cause agree by construction where the
  site is downstream.

`tests/pairs/hunk_inert sizes`: the sum's rewrite (hunk 1, equal on every input) and the label's change (hunk 2); the
witness is the return, in no hunk; the reversion of hunk 1 leaves the candidate's observation, that of hunk 2 changes it
at the return: the witness is hunk 2's, hunk 1 is `reached, no difference within the bound`.

## 2. hunk-objective: the search goes on for the hunks with no difference yet

Past the first witness, within the bounds that exist (`WITNESS_SHARE`, `SEARCH_SHARE`, `REACH_CEILING`, the quarter the
world search has; no new bound), the search's objective is an input that reaches a hunk not yet witnessed and shows a
difference there:

- the input search (`searchInputs`, `goals`): the drawn inputs at the frontier of an unwitnessed hunk's targets go first
  (the goals' frontier before every target's); the stops are w9i's.
- the world search (`searchWorld`, `onDiff`), which did not run past a witness before: it runs for the goal hunks, each
  start and each run `executed` and `infected` by the goal hunks' values and statements alone (`executedIn`, `infectionIn`
  over the draws' kept `view`), so w9bd's exit climbs start when no draw ran the goal hunk, and w9l's infected climbs when
  a draw's values differ there. A divergence whose kept site is at a hunk already witnessed is kept (its site) and the
  climb goes on from that run as from an equal one, with what it tells (`passed` in the summary); the search ends when a
  goal hunk is witnessed and no goal is left, when `WITNESS_SITES` are held, or at its bounds: what is left of
  `REACH_CEILING`, at most the quarter it has without a witness. Without a witness the world search is as before.

`tests/pairs/hunk_exit summary`: every input returns in the loop at a world answer (a return, not a throw: the input
search's unblock changes do not apply, no literal is compared); the candidate's added read before the loop is witnessed on
every input; the exit climb for the hunk behind the loop sets the answers (a deprecated flag absent, a missing label a
handle) and the summaries differ. `tests/pairs/hunk_masked register`: a changed request every input makes (hunk 1), then
a changed value the world masks (the cache counts seven of nothing); the infected climb's guided move (w9ac) sets the
count and the sides add different entries.

## 3. hunk-trace-regions: every region the traces differ in

`fieldDifferences` names one site per field, and the trace's is its first differing event (w8n). A changed call early in
the unit then hides every later difference of the trace on every input, whatever the search reaches (svelte's hunk at
145: a dropped call, after the pull request's own at 80-89). `traceRegions` diffs the two traces as event texts
(`changedLines`, the same Myers routine, traces up to `TRACE_REGION_EVENTS` events, 400 edits) and locates each region
after the first at its first event's statement, as the first is; a region counts when it names a candidate statement no
field before it named (the rule of w8n's mechanism 2), its `where` carries `region: true`.

## 4. hunk-record: the record says per hunk what lean found

`bound.hunks` (the certificate's `lanes.B.bound.hunks`; `hunks` beside `witnesses` in the lane B result), one entry per
hunk of the unit, in file order:

```
{ lines: { parent: [a, b] | null, candidate: [a, b] | null }, before?: { parent, candidate },
  verdict: 'witness' | 'reached, no difference within the bound' | 'unreached',
  site: { candidate, parent, field, source? }      // a witness's site
      | { statement: { side, line } }             // reached: the hunk's first changed statement
      | null,
  inputs: { witnesses?: [the witnessing inputs, at most 3], ran, of } }   // ran: the runs (drawn, searched, world) that ran the hunk, of the runs on both sides
```

A row's `witnesses[].where.hunk` rides to the checker as the witnesses do (pr.mjs copies `where`); `bound.hunks` is in
the certificate. For the checker's ledger to name a hunk lean reached and found equal instead of "witness elsewhere",
pr.mjs would copy `lanes.B.bound.hunks` onto the row as `hunks` and `instruments_lean.py` ROW_KEYS would list it (both
outside this lane; told to the lead).

## Soundness and cost

- No false WITNESS: every witness is lane B's own (two real executions, the replay for a searched one); the attribution
  and the record add fields and never a verdict.
- The reversion runs the candidate's text with one hunk put back: the same loader, the same input and world answers, a
  side observed and compared, never a verdict of its own.
- No part reads a repository's name, the truth, the mutation or a bench file. The hunks are the diff's; the goals are the
  hunks no kept witness names.
- Cost: the record and the attribution by site are free; a reversion is one side's run per hunk on an input with a
  downstream site, once per input; the world search past a witness is bounded by what is left of `REACH_CEILING` and
  the input bound `n` (the quick set's walls: `lane/w9cw-hunk-witnesses-result.md`).

## Functions touched

- `exec/search.mjs`: `changedLines` (hunks), `reachTable` (`changedOwn`), `valueSites` (`lines`), `probeKeys` (`sid`),
  `hunkIndex` (new), `sideProbes` (`reachHunks`, `branchHunks`), `searchPlan` (`hunks`, `hunkOf`, `hunksOfTarget`,
  `valueHunks`), `searchInputs` (`goals`), `searchWorld` (`onDiff`, `passed`).
- `exec/run.mjs`: `noteHunks` and the probes `siteState.b/r/v` (`ranHunks`, `ranValue`, `ranStatement`, `valueKeys`),
  `virtualFiles` and `loadInner`, `mountSides` (`files`, `aside`); in `runPairOnce`: `viewOf`, `executedIn`,
  `infectionIn`, `revertedText`, `causeByReversion`, `siteHunk`, `attributionFor`, `witnessedHunks`,
  `unwitnessedHunks`, `noteRun`, the goals of the input search, the world search past a witness (`goalHunks`,
  `starts`, `onDiff`), `bound.hunks`; `traceRegions` and `fieldDifferences`.
- `tests/break.mjs`: the four names.
