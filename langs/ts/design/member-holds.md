# A receiver's own collection may hold the argument (member-holds, input-holds)

## What was missing

collection-holds (ba85dfd8ef, 2625f03d44) turns a lookup that misses (`this.live.has(item)`) into a search change: the
collection takes the looked-up object. On the writer's member search (new-unit.mjs memberCall) it never fired on a receiver
field: memberCall passed `ownFieldsOf(picked)` and its `picked` has `receiver: null`, so holdsChanges saw no field (a debug
dump on n8n#41825~h3: `own` null in 76 of 76 keeps), and no `this` change was applied before the call. And a looked-up
object that is a drawn record (no handle, so no path) recorded no pair at all (search.mjs meetPairOf held only handles).

## The rule

- member-holds: memberCall gives holdsChanges the receiver's own fields as values (a constructed receiver's real Set, Map,
  WeakMap, list) and applies a `this.<field>` holds change before the call, as pickUnit's holdOwn does on the pair path; the
  written test states it: the argument is declared once (`held_k`), the receiver's collection takes it after `new C(...)`,
  the call is handed the same object.
- input-holds: a lookup of a plain object of the run's inputs records `holds` with the object; holdsChanges names it by its
  place in the inputs (`in:[k, ...keys]`, run.mjs inputPathsOf over `env.inputsNow`), and fake.mjs holdIn resolves that place
  in the next run's own inputs (memberCall and ownSearch.run set `env.inputsNow`).

## Count and measure

- Fixture (tests/member-holds.mjs): a guarded statement completed and stated with the rule; unreached under each switch and
  on the base.
- By hand, pr.mjs with the bench's arguments: typescript-go#4642~h3, #3436~h3 and n8n#41825~h3: no change (PR and mutant texts
  byte-equal before and after; lane dossier). 4642's search past its guard ends at its time bound with 63 runs refused by
  the writer's gates; 41825's stops at the two-member compare (no meet).
- A drive-argument form (apply the change when the drive draws the argument) was built and taken out: a drive's argument is
  drawn from the cache, the handle the change already made, so it changed nothing measured.

## Limits

- A Map takes the object with an undefined value in the test (lean's run gives it the map's first value or a handle); a
  case whose outcome rests on that value fails the self-check and is dropped.
- Only a top-level argument (`in:[k]`) is stated in the test; a deeper place is applied in lean's runs but not written.

## Switches

`LEAN_BREAK=member-holds`, `LEAN_BREAK=input-holds`.
