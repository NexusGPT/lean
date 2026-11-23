# member-survivor-search: a class member's surviving planted changes searched (m-hard-ask, 23 Nov, the lead's M1)

## The fault

The writer's survivor search (exec/new-test.mjs survivorSearch, lane hs-survivor-search) never ran for a class member:
the writer called it only when `own` was unset (`own = d.member` for a member), its starts left out receiver cases,
its literals and its rerun asked for a search that is not a member's. A member whose test caught no planted change
kept it so: on the stored records 16 of 58 caught-none units are members with no `searched` record at all.

## The rule

The member search lean already has (new-unit.mjs memberSearch: a run is memberCall on the receiver kind and draw the
recipe's `from` names, its changes applied to the method's arguments and to the world's answers) is the survivor
search's run for a member:
- the starts are the receiver cases; a start's `from` is its own index (kind and draw);
- the moves are the world calls the case made, made to fail, and memberSearch.changes over the plan's literals;
- THE FENCE: a constructed receiver is the constructor's own object; its moves are the method's arguments alone (a
  change whose place is an argument index), never a field set after construction, so no test pins a value of an object
  no constructor makes. An object receiver's fields are drawn by the recipe itself, so its moves stay as memberSearch
  gives them;
- every kept case passes the writer's gates as every case does (admit, the same load, the replay on the unit null, the
  self-check); the runs count against SURVIVOR_TRIES and the mutant loop's clock.

The record's `searched` gains `memberMoves` (a member's runs by the place each move changes: `args`, an argument;
`fields`, a receiver field the recipe draws as a world answer, as an object receiver's are; `other`) only where a member
start made a run: a constructed receiver's are `args` alone.

Switch: LEAN_BREAK=member-survivor-search. Test: tests/member-survivor-search.mjs.
