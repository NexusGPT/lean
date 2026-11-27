# list-receivers: what a list method with a callback is called on is a list (the lead, 27 Nov)

## The gap

An input field whose type lean does not read whole (a schema's inferred row, a type of a package that is absent, an
imported interface read one level) is drawn as a plain empty record. Code calls a list method on it with a callback:
`requirement.usedBy.filter(({ kind }) => kind === 'workflow').map(({ id }) => id)`. The run throws "filter is not a
function". The shape repair (design/throw-shape-repair.md) reads the unit and the functions of its own file: a call in
another file has no chain, so nothing repairs the place. And when the place is a list, the compared name `kind` is bound
by the callback's object pattern, not read as a member (`c.kind`): the absent-member meet
(design/m-reach-absent-members.md) holds no receiver for it, so an element that lacks the member never takes the value
the compare met.

Read on a stand-in that reproduces a missed hard-set case figure for figure (27 Nov): search tried 270, kept 0, stop
"every unreached target had its turn"; 238 of the search's proposals hold `usedBy: {}`; no try names `kind`. The same
stand-in without the filter is found by the draws.

## The rule

search.mjs meetTable, site `listed`: the receiver of a call of `filter`, `map`, `flatMap`, `forEach`, `some`, `every`,
`find`, `findIndex`, `findLast`, `findLastIndex`, `reduce`, `reduceRight` whose first argument is a function written in
place (an arrow or a function expression), the receiver a name or a member chain outside an optional chain. With it the
names the callback's element parameter unpacks (an object pattern, one level, four names at most). In every meet span:
the unit's and its callees' files, as the other sites.

run.mjs `state.mw` holds what the receiver is in the run:
- a plain record (no list, no handle, no instance of a class): kept by identity; listedMeetChanges gives the place of
  that record in the inputs a list of one empty record, in the meets' tier, marked as a repair;
- an empty list: kept as a loop's empty list is (growsOf);
- a list with elements: each of its first four elements holds each unpacked name as a member (`held`, marked `member`),
  so an element that lacks the member takes the value a compare of the run met (absentMeetChanges), as the receiver of
  a member read `c.kind === X` does.
Syntax gives the place, the run gives the object and the value; nothing names a member, a method of a program, or a file.

`LEAN_BREAK=list-receivers`: no such site, as before.

## The absent receiver

The first form kept the receiver by identity (a plain record at the place). A member that is ABSENT has no identity:
`requirement.usedBy.filter(cb)` on an element `{ id }` throws "Cannot read properties of undefined (reading 'filter')".
Read on a real trace (the measuring aid, 27 Nov) and on the pair `wide_absent`: the element type of an input list lean
cannot read (a type of another package) is drawn `{}`; the lookup meets its id; every run that passes the lookup ends
on the absent member, in a third file, and no input completes the loop body.

The rule: when the receiver of a marked site is a member read `o.m`, the site's mark also takes `o` (`mj`, before the
read). A receiver that is `undefined` or `null` whose `o` is a plain record of the inputs is kept as (`o`, `m`)
(`listedAbsent`), and `listedMeetChanges` gives the place of `o` plus `m` a list of one empty record, in the meets'
tier, as for a plain record. The element's members come next as before (the names the callback unpacks).
Syntax and identity only: no repository, package, unit or member name is read.

## A chained list method

`xs.filter(f).map(g)`: the receiver of the second call is the first call's result, a list whose elements are the
first list's (a filter, a slice of them) or made from them. The site is marked on that call result as on a name: the
names the second callback unpacks are members of the elements it is handed. Read on the pair later_lookup of
tests/past-reach.mjs: the id unpacked after a filter was no held member, so nothing could give it a value.
Switch `LEAN_BREAK=list-receivers-chained`.
## A repair is a step

The repair of this rule is proposed from an entry's own run, and a try is an entry only when the search keeps it: when
it ran more statements, read a new compared site or got further. A try that passes a gate and then throws on the
absent member runs fewer statements, and reads no new site when another path already read it. Read on a real trace
(27 Nov): the tries that set the id the lookup wants end on the absent member in a third file; another list of the
input had reached that site before; no mark, no entry, no repair for that element.

The rule (`repair-steps`): the result of a try says whether its run holds a list repair its base's run did not
(exec/run.mjs repairOf, by the repairs' places); the search keeps such a try as a start, at most REPAIR_STEPS
times a search, and never counts it idle. Switch `LEAN_BREAK=repair-steps`. Pair `wide_absent_met`.

## Test

tests/list-receivers.mjs, pairs join_filter (a pattern parameter), join_filter_member (a member read), join_no_filter
(the control). Red first: before the rule the first two are PASS-bounded ("no input completes line 18").

## What it does not do

A method of a Map or a Set with the same name (`forEach`) called on a plain record is no list: the record still takes a
list, and the run that follows shows whether it goes further (a repair that does not is not climbed). A callback handed
by name (`xs.filter(isWorkflow)`) is not read. A pattern nested two levels gives no name.
