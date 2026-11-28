# new-unit-read-steps: a new unit's search keeps a step that first reads a compared site

Switch `LEAN_BREAK=new-unit-read-steps`. Code: exec/new-unit.mjs searchMeets (`sites`, `newRead`), ownSearch and
memberSearch (`newRead`); exec/new-test.mjs reachSearch's run (returns `newRead`); exec/run.mjs siteState.rr (an order
compare is a compared site). Check: tests/new-unit-read-steps.mjs on tests/fixtures/new-unit-read-steps.

## What was read

The record of a new method on the hard set (28 Nov, stored run h108f76): its guard `exceeded.length > 0` never took its
true branch, the search tried 22 and kept 0, "no change left". The guard needs several changes of one input: a counter's
key that names an entry of the request (a keyed read), and that entry's count above its limit (an order compare inside a
`filter` callback). design/member-holds.md had already read it: "41825's stops at the two-member compare (no meet)".

On a stand-in of that shape (a direct method: `table[counter.prop]`, then `entries.filter((e) => e.used > 5)`), with the
search's log and a reading line that printed every try's branch outcomes: the keyed-read meet `arg0[1].prop set "k0"`
took the entry's branch (its `entry ?` true) and so ran the compare for the first time; it completed no new statement,
and the search never kept it. The pair path keeps such a try as a step (run.mjs newReadOf, lane m-hard-ask-next-gates:
a recipe one change further compared at a site the recipe it extends never compared at; search.mjs keeps a meet change
with `newRead`). The new unit's search (new-test.mjs reachSearch) returned only `further` (an unblock that stopped a
throw): a new unit had no such step at all. And an order compare's recorder (`rr`) never named its site among the run's
compared sites, on either path.

## The rule

- exec/new-unit.mjs searchMeets keeps, per recipe, the compared sites its run read (`env.siteState.metSites`), and
  answers `newRead(recipe)` as run.mjs newReadOf does: the recipe's sites hold one its base's (the recipe less its last
  change) do not.
- ownSearch and memberSearch hand it on; reachSearch's run returns `newRead` on a try that completed nothing new.
  search.mjs then keeps it as it keeps the pair path's (a meet change only, at most NEW_READ_DEPTH in a row).
- exec/run.mjs `rr`: an order compare's site (`<file>:bound:<k>`) is a compared site of the run.

Syntax and the run's own records only: no repository, package, unit or member name is read.

## Measured on the stand-in

tests/fixtures/new-unit-read-steps (`Quota.over`), --n 30: with the switch off 6 of 7 statements, the statement of line
17 never completed, 2 cases, 5 of 14 mutants killed; with the rule 7 of 7, 4 cases, 12 of 14 killed
(/root/fast/hw28-fx1-on.json, hw28-fx1-off.json). On the stand-in it came from (zz-probe-wide/v1b, the same unit) the
same; with the table's values typed `Entry | undefined` (v1): 6 of 7 and 5 of 14 off, 7 of 7 and 11 of 14 on
(/root/fast/hw28-b1-v1-on.json, hw28-b1-v1-off.json).

## Limits

The real unit needs more in the same input (the receiver's WeakMap holding the request, and a compare of two members
both lean's handles): this rule alone does not reach its guard on the stand-in of its whole shape.
