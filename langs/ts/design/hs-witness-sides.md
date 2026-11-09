# hs-witness-sides: every witness names its two sides

Lane hs-witness-sides. Mechanism `hs-witness-sides` (tests/break.mjs). Pairs `hs_witness_sides_sequence`,
`hs_witness_sides_outcome`, `hs_witness_sides_exports`.

## The gap

A reader of a WITNESS row (the checker's renderer) states what differs from `where.parent` and `where.candidate`. The
trace path (`firstDifference`, `moduleDifference` for `trace` and `pending`) has always put the two records there. Every
other path left `where` without them while the witness itself held the two sides whole (`w.parent`, `w.candidate`),
which the row drops (pr.mjs `witnessForm` keeps `where` alone):

- a rendered component's sequence step (exec/run.mjs runSequences, the hunk sequences, the schedules, the finite
  exploration): `where` is `{ field: 'sequence', command }`, the step's two observations on the witness only;
- a function's or a module's `outcome`, `module`, `pending` (firstDifference's `return { field: k }`; moduleDifference's
  `{ field: 'outcome', lines }`);
- an environment program's step (`{ field: 'program', step }`);
- a module's export or binding: its two whole values in `where`, unbounded (a binding's side of 15 497 characters on
  the hard set), a function as `{$fn: '#k'}` alone.

On the 89 real pull requests of the hard set (records of hard-all-w9g25) 77 witnesses rendered with nothing stated.

## The rule

One reading, by the shape of the two values and never by a field's name beyond `where.field` itself:

1. **Which values** (`observedSides`, at lane B's one exit, `runPairInFlight` after `annotateWitness`): a witness whose
   `where` names no side and that holds its two observations gets them read: when both observations are records holding
   the field `where` names, that field's two values (a missing one `{$absent: true}`); else the two observations
   themselves (a sequence step, a program step, two trees, two handler lists). The schedules' witness gets the `where`
   every other sequence witness has (`field: 'sequence'`, the step's command).
2. **Bounded** (`witnessSides`): each side at most `SIDE_LIMIT` = 400 characters of JSON. The limit is the trace path's
   own size: of the 780 trace records the hard set's rows carry in `where`, the median is 84 characters and the 90th
   percentile 342. When either side is longer, the two values are read down to their first difference: two lists at
   the first index whose entries differ; two records at the one member they differ on, when both hold it. `where.at`
   names where the reading stopped (`retries`, `trace[3]`, `tree.children[1]`), `''` at the field's value itself. Two
   records that differ on several members, or on one only one side holds, keep those members alone and count the
   agreeing ones they dropped (`$equal: n`); the members share the bound, the short ones whole, so an operation keeps its
   `op` and `path` beside its cut arguments. A side still too long is cut: `{$cut: '<the first characters>…', chars:
   <full length>}`, never silently.
3. **The module's exports and bindings** take the same reading (`moduleDifference`): the two values of the differing
   export or binding, bounded as above.
4. **Sites unchanged**: the sides read here say what differs, not which operation a site is. pr.mjs `siteWitnesses`
   keys a witness on its `where` without the sides when `where.at` marks them as read here, so a row holds the same
   witnesses as before.

The trace path's own sides are kept as they were: the checker classes them by their `op`, and bounding them is not this
lane's change (their largest is 17 914 characters on the hard set; a later lane may bound them with this reading,
which keeps `op` on a cut record).

LEAN_BREAK=hs-witness-sides: no sides read, the module's exports and bindings their whole values, the schedules'
witness without a `where`.

## Not reached

The module unit's `outcome` takes the rule (observedSides reads `outcome` off the module's two observations), but on this
tree no input makes it differ: the unit's own module whose load throws keeps the throw on `env.loadThrew` (exec/run.mjs
`keepThrow`, lane w9ep) and `observeModule` reads `{ returned: 'evaluated' }`; an undeclared name read at load is
answered as a free global. A module whose top level throws unconditionally is PASS-bounded against one that does not.
Under LEAN_BREAK=w9ep-load-throw the outcome differs and its row names `{"returned":"evaluated"}` against
`{"threw":{"$error":"RangeError","message":"…"}}`. Reading `env.loadThrew` into the module's outcome is a change of
verdicts, left to the lead.

## Pairs

- `hs_witness_sides_sequence`: two components equal at the mount that differ after a click; each row's `where` names
  both sides of the step (`saved`/`stored`, `moved on`/`at the start`).
- `hs_witness_sides_outcome`: a function that returns 0 on a negative port where the candidate throws; the row names
  `{"returned":0}` against the RangeError.
- `hs_witness_sides_exports`: a default export longer than the bound that changes one member; the row names `at:
  retries`, 3 against 4.

Each is red on the base (no sides; the exports' whole records past the bound), green with the rule, red under
LEAN_BREAK=hs-witness-sides. The check is pr-pair's `sides` row key (tests/pr-pair.mjs).
