# hs-literal-redraw — a case re-drawn on its literals

## The shape

A case lean drew on one of its handles (a stand-in for a type it cannot read, an input handle, a handle the world made)
is restated by the test as a literal built from the reads lean recorded. Lane w9eb (`reobserve`) runs each such case's
test alone under the runner model and drops the case whose run does not pass (standInOutcome, handleOutcome). But the case
is still a case of the unit on those literal inputs: what the test must assert is what the unit gives ON THE TEST'S
INPUTS, measured by the test's own run, never what lean saw on the handle. A dropped case took its statements with it,
and the bar (`reachedAny`, read on lean's handles) then held the test to statements only the dropped cases completed.

## The mechanism

1. **The runner model reports what the test's run gave** (exec/new-tests.mjs). `Failure` carries `index` (the runner's
   `state.assertions` count at the throw, less one: the failing assertion's place among the test's assertions) and, for a
   value matcher (`toBe`, `toEqual`, `toStrictEqual`, `toBeUndefined`, `toBeNull`, and so their `resolves` forms;
   node:assert's `strictEqual`, `deepEqual`, `deepStrictEqual`), `actual`. `runTests` puts on each outcome `index`,
   `actual` rendered by value (fake.mjs `render`: a value of lean's world stays a `$fake`, a function a `$fn`), and, given
   `reach` (the unit's statement keys), `reached`: the statements the test completed, read from the candidate's probes
   (new-unit.mjs newUnitProbes marks; run.mjs sandbox hooks record into `env.siteState.hits` while it is a Set: one Set
   per test, from its hooks to its end).
2. **The case's assertions in text order** (exec/new-test.mjs `testText` `asserts`, `handedBody` `asserts`): a value
   assertion by its route (`['outcome']`, `['drive', k, 'first'|'again'|'omitted', j]`), null for another (a throw, a part
   of a node:assert value that holds functions). The spies', the requests' and the receiver fields' assertions come after
   every value assertion and are not listed: an index past the list is no value.
3. **A case re-drawn on its literals** (`writeRoute` `redraw`, called by `reobserve` on a held case whose single-case
   check fails): when the failing assertion is a listed value, the value is replaced by the run's (`redrawnValue`: a
   function where the replaced value held one of lean's handed-out functions stays that handle, so the drives are reached
   through it; any other function prints no source), the handed body rebuilt (`usableCase`), the text checked again, at
   most `REDRAWS` (6) rounds within the re-observation's CPU bound. A round whose value holds a value of lean's world, a
   cut (`$deep`), a cycle or a function of the run's ends the re-draw: the case is dropped as before, its state restored.
   A case that passes is `literal` with `redrawn` (each value's route, the first difference) and `reached` = its passing
   run's probes (lean's reading kept as `handleReached`). A re-drawn value is asserted by `toEqual` (`redrawnAt`): the
   run's value is rendered by its own enumerable members whatever its class, which toEqual reads alike; toStrictEqual
   compares the class too, which no literal states.
4. **A literal case's mutants run through the runner model** (`literalRun`, `replayOf`; `killsOf` `literal`, `killsAgain`,
   the survivor search's `replay`): the case's test run against the mutant's virtual file (`checkOf` `against`); killed
   when it does not pass, `load` when it selects nothing. Never `replayCase` on lean's handles. The kill count stays
   reported, never required.
5. **The bar** (b70b8ec7bb): the kept cases' `reached` is measured (a literal case's is its run's), the bar stays
   `reachedAny`, every statement lean reached on any draw, a re-drawn case's handle reach included: a literal that
   completes less than lean's handle did never lowers the bar (pair new_unit_test_route_fallback: a re-drawn
   `"0[object Object]"` case of the callers route at 2 of 3 statements took the place of the own route at 3 of 3).
   `selectCases` takes a case that holds on lean's outcome before a re-drawn one for the same statements (pair
   new_unit_test_stand_in_members). Deviation from the brief's point 4, which read the bar on measured reach.
6. **The record**: `redrawn` on the proposed test (case index, caller, each value's route and first difference);
   `reobserved.redrawn` beside `tried`/`dropped`.

LEAN_BREAK=hs-literal-redraw: the case is dropped, as before. LEAN_BREAK=hs-literal-redraw-kills: a literal case's
mutants are replayed on lean's handles (every mutant counts as killed: the replay's outcome is not the asserted one).

## Deviations from the brief

- The re-draw runs against the candidate only: a unit tested under the export a proposal adds (`needsExport`) runs on
  an exported sibling, which holds no probes (no measured reach) and whose mutants would need the export edit on the
  mutant's text; such a case is dropped as before.
- A re-drawn value is asserted by `toEqual` even where lean's value held `undefined` members (toStrictEqual compares the
  class of the run's value, never stated by a literal). node:assert has no class-blind deep form under
  `node:assert/strict`: a node:test case whose value is a class instance keeps failing and is dropped as before.
- Only the single-case check of the re-observation re-draws. The whole text's self-check (the `for (;;)` loop) does not:
  where its cases share one load and a module counter moves between them, vitest's per-case load (lane hs-call-time-load)
  gives each case the run it was re-drawn on; jest and node:test keep lane hs-writer-route-fallback's case drop.
- A throw where a value was asserted (or the reverse) is no value to re-draw: the case is dropped as before.

## Pair (red on b70b8ec7bb: to be redesigned)

With the bar of point 5 the pair's `computed` branch (line 14), reached only on lean's handles, holds the test to the bar:
nodeOf and nodeMaker are below the bar again, as on the base. A pair needs a statement the dropped cases reached on the
handles and the re-drawn ones reach on their literals (the id's 82 and 84), with no case passing un-redrawn there.

`tests/pairs/new_unit_test_literal_redraw` (nodes.ts: `nodeOf` directly, `nodeMaker` through the function it hands out).

## Lane hs-coerced-handles (design/hs-coerced-handles.md)

A handle the unit coerced is restated by lean's coercion answer (no more `"[object Object]"` re-draws: the pairs
route_fallback and stand_in_members now pass un-redrawn on their coerced values), and the re-draw runs only when every
handle restated as an object or list literal stands where its declared type admits one (`literalPlaceRefused`): a
handle a stub or the load made, a drive's argument, a primitive-typed place refuse it. The pair of this lane was
redesigned there (a member's kind, `function` on lean's handle, `object` on the literal, same branch), red under
LEAN_BREAK=hs-literal-redraw; the masked row hs-load-closers-2-load-numbering is red again.
