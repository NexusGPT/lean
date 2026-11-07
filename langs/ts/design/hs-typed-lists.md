# hs-typed: a list the world answered takes the values the unit compares against

Lane hs-typed, on 74ffdd318e (`lane/w9fg`). The class: a guard on a typed answer's contents (a list's length and
elements, a record's field that meets an input, an index into a drawn list) that the draws make fall the same way on
every input. The five ids of the hard set on int11 (n8n#41943~h1, ~h2, n8n#42117~h2, gemini-cli#27570~h2,
n8n#42349~h3) are read one by one in `/root/lanes/hs-typed/final.md`.

## The gap

A world answer typed by its declaration is drawn from that declaration (fake.mjs `typed`): a list of a literal union
(`NodeConnectionType[]`) comes back empty on most draws, otherwise with a few literals drawn apart from what the unit
compares them against. The search's only move on a list inside a world answer was a meet on one of its elements
(lane w9bm, `worldMeetChanges`): an element the unit compared with another value takes that value. A list with no
element never ran the comparison, so it has no meet, and a guard that wants two matching elements (a loop over all but
the last of a filter's matches) needs two meets in turn, of which the first reaches no new branch and is not kept.

## The rule (`hs-typed-lists`)

A list of primitives the world answered, empty or not, is a leaf of the search (run.mjs `worldListsOf`, walked as
`worldLeavesOf` walks the cache: a typed row's field, a call's answer, the untyped menu's empty list). Its moves
(search.mjs `worldListChanges`): the list made one element long and two elements long, every element the same value,
a value the unit compares against:

1. the other side of a pair one of the list's own elements did not meet (`meetValues`), then
2. the values the pairs of every run so far compared against (`metPool`, kept in run.mjs `keepMeets`: each pair's
   compared side first, then its own), at most two values per list,

each only when the element's declared type admits the value (fake.mjs `typedSpecs` keeps the declared shape of every
typed answer; `elementOf`, `fieldOf` step into it), any primitive for the untyped menu's empty list, the elements' own
type when no declaration is known. A change sets the whole list (`{ at: ['world', path, ...keys], op: 'world', value:
[v] | [v, v] }`); fake.mjs `edited` hands a copy per run, so what the unit does to the list stays in its run. The changes
sit in the meets' tier and are never inert, as the meets are. The rule reads a run's world answers, the unit's
comparisons and the declared types; never a repository, a file or a unit.

Under `LEAN_BREAK=hs-typed-lists` there is no list change and no pool.

### Where the list changes are tried (second commit)

Measured on n8n#41943~h1 the first commit moved nothing: every target branch was reached by the draws, so the input
search never ran, and the world search's infection (one change to a draw, the m-th change of every draw before the
(m+1)-th of any, within half the budget: 15 runs) listed the input's leaf changes alone. Three parts:

1. **The world search's infection lists a draw's list changes first** (run.mjs, the world search's `changes`): before
   the input's leaf changes, and also when no changed condition holds a literal.
2. **A call's own list answer first, the latest answered first** (`worldListsOf`): a list that is the answer itself
   (keys empty) before a list inside a record, then the shallower, and among those the one answered last (nearest the
   changed code, as the world moves order a run's answers); at most eight per run. Before, the cache's order put the
   lists of a node's description (`inputNames`, `outputNames`) first, which the unit never reads.
3. **The draws that ran the changed code are infected first** (search.mjs `infectNext`, `LEAN_BREAK=hs-typed-infect-ran`:
   the draws' order alone): a change infects only a run that computes the changed values; on n8n#41943~h1, 24 of the 30
   draws left the unit before the changed loop, and the first 15 tries went to draws 0 to 14 in order.

## The pair

`tests/pairs/search_typed_lists`: `Router.route` reads the ports a typed service answers (a list of twelve literals),
keeps the `main` ones, and for every main output but the last moves its negative items to the failed list; the
candidate moves zero too (`x < 0` against `x <= 0`). Only an input whose ports hold two `main` runs the changed line.
PASS-bounded on 74ffdd318e, WITNESS with the rule (the ports `['main', 'main']`), PASS-bounded under the break.

## Measured

See `/root/lanes/hs-typed/final.md` (one.py on the five ids, before and after; the hour run `only-hs-typed`).
