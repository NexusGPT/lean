# hs-search-depth: two moves of the input search past a gate the draws hold shut

Lane hs-search-depth (on lane/w9g17 72bee816d3). Pairs `search_null_handle`, `search_guard_off`; break rows
`hs-search-depth-handle`, `hs-search-depth-guard-off` (tests/break.mjs).

## The stops read (the ten yardstick ids, A pair by hand)

Every one of the ten is a reach stop on its A pair (the planted hunk alone): the planted line is `unreached` on both
sides, so no conversion string, loop count or default value at the line itself is ever evaluated. The gates in front
of the line are what the search fails to open (final.md has the chain per id). Two of the stops are input-search moves
that are missing in general, and three.js#34502~h2 needs both:

1. A leaf held `null` or absent whose declared type admits an object lean draws as a handle (a `service`: an
   interface, a class it fakes, a JSDoc `?Object`) has no change that makes it an object. `drawnRecord` builds a
   record and only for a record option (and never at a parameter's own place); a service has no record. A draw that took
   the null option stays null under every change, and a gate past `x === null` waits for a draw that took the handle
   *and* every other leaf the gate needs (34502: `clear(color, depth, stencil, descriptor = null)` reaches
   `descriptor.textures === null` false only on a draw with a handle descriptor and a flag set; the three handle
   draws of 30 hold every flag false or a `this.gl` that throws).
2. A run that threw inside a call that a truth test of a parameter let it into (`if ( setFrameBuffer )
   this._setFramebuffer( descriptor )`, `setFrameBuffer = true` by default) has the guard's leaf only as an ordinary
   change (tier 1), behind the meets; the meets' climbs go into the throwing call's world answers, one deeper answer at
   a time, and on a unit whose tries cost 0.5 s of CPU the bound ends the search first.

## The moves

- **Null leaf made a handle** (search.mjs changesOf `drawnHandle`, op `handle`): such a leaf (at any depth, a
  parameter too, and an omitted parameter right after the given ones) is made a handle in the meets' tier, as gen.mjs
  draws a service: run.mjs hands applyRecipe a maker that calls the side's `env.fake(path, spec, standInShape(spec))`
  at the leaf's path, so both sides get the same handle. A type that admits a record takes the record (drawnRecord)
  instead. Only the pair path's input search asks for it (`handles: true`): the writer's searches (new-unit.mjs,
  new-test.mjs) state their inputs as literals, and a handle is none.
- **Guard turned off** (search.mjs paramGuards + guardOffChanges; run.mjs keepBlock keeps the run's hits): the
  guards on a parameter are the unit's two-way conditions that are a truth test of a parameter's path (`x`,
  `!x`, `opts.a.b`; the parameter never assigned in the unit), by the outcome that enters the first arm. On a run
  that threw, of the guards whose entering outcome the run took, the one written last (nearest the throw) gets its leaf
  set to each falsy value its declared type admits (`false`, `null`, `0`, `''`; `undefined` only when no default stands
  in for it), or truthy for `!x`, as unblock changes (the meets' tier, never inert, climbed when the run goes further).
  It adds no value a leaf could not take: it orders the search where the throw says the guard is.

## Measured

- three.js#34502~h2 A pair by hand: PASS-bounded (130 tries, CPU bound) -> WITNESS (trace at line 842, the planted
  hunk 840, 20 tries). Under either break alone: PASS-bounded.
- `search_null_handle`: PASS-bounded on the base (111 tries, no change left) and under its break; WITNESS with it.
- `search_guard_off`: PASS-bounded on the base and under the handle break; WITNESS with both in 5 tries; under the
  guard-off break alone WITNESS in 34 tries (the resumed turn finds the flip: cheap tries leave the plain search room).
- Tried and dropped: a kept entry with an inertness of its own (a leaf found inert before a new gate live again past
  it): no effect on 34502 nor on the pairs.
