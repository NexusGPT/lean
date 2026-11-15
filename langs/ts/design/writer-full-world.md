# The writer's draws hold the full-world tier (writer-full-world)

## What was missing

Lane B's draws (run.mjs, the pair path) put every WORLD-th input in the full-world tier (fake.mjs enterWorld, gen.mjs
worldTurn, design/world-reach.md): the world answers every untyped read with a handle, never a dead value, so a chain of
reads through what the unit is handed reaches its end. The writer's own draws (new-unit.mjs runNew, the reach search's
ownSearch.run, and their replays in new-test.mjs replayCase) never entered it: every read took the varied menu (a handle
about one time in two, else null, undefined, `[]`, `''`, 0, false, true). A unit that walks a chain of calls on its
parameters (a fluent API, a node graph a library builds lazily) met a dead value somewhere on every draw and threw
before its last statements, so no case completed them and no mutant there could be told apart.

Traced on three.js#34402~h1 (`sampleDirectional`, VXGIConeTracer.js; the JSDoc names `VXGIVolume`, `Texture3DNode`,
`Node<vec3>`, none in scope, so lean reads them as opaque and draws stand-ins): every one of the 8 kept cases throws (a
TypeError on a dead answer, or a seeded fault); the loop's last statement (line 68) is never completed and the planted
`axis <= 3` survives. A hand run of the unit with real TSL nodes, and with handle-like stand-ins only (a callable proxy
answering every key with another), completes in both (lane dossier, logs/223, logs/224): the stand-ins are enough when no
read answers a dead value.

## Count (447 PRs, both halves)

- The lead's question first: units of open coverage files with JSDoc-typed class parameters drawn as stand-ins: 27 units in
  14 open files (three.js 25 units, svelte 2; the React files are Flow, not JSDoc).
- The rule's reach: units whose records name a statement "every input threw before" it: 43 (odd) + 49 (even), in 21 + 27
  open files whose reason is proof/new-code. How many of those throws are dead answers, and how many files flip, is not
  measured here.

## The rule

After the reach search, the writer makes ceil(n / WORLD) extra draws of the unit (4 for n = 30), past its own (`from` = n + k),
each in the full-world tier (turn k: fake.mjs enterWorld with the turn given) and with no seeded fault (`quietFaults`: the
writer's other draws fault). It runs them through the unit's own search run (ownSearch.run, recipe `{ from, changes: [],
world: k }`) and keeps a case as the reach search keeps one: it completes a statement no usable case completed, leaves no
request pending, and the writer's gates admit it. Kept cases sit at WORLD_INDEX + k (past the reach search's, before the
survivor search's), enter the behaviour record as a search's case does, and replay with the same tier (replayCase reads the
recipe's `world`); a survivor search started from one keeps its world. The writer's own draws are untouched, so a test
whose draws already complete every statement is byte-equal.

A first form gave the tier to the writer's own draws 4, 12, 20, 28 (as lane B does). It moved three.js#34402~h1 the same way
but changed other draws, and the pair `new_unit_test_thrown_class` (releaseAll's expected text names a drawn value) turned
red; it was replaced by the additive form before any commit (lane dossier).

## Limits

- Only units with their own search (exported or under an export, not members, not through callers).
- A draw is kept only for a statement no other case completed; a mutant at a reached line that only a full-world draw tells
  apart gains nothing unless that draw also completes a new statement.

## Switch and test

`LEAN_BREAK=writer-full-world`. `tests/writer-full-world.mjs`: a unit handing 120 reads of its JSDoc-typed parameter to a repository function that
checks each (`n.isNode`); its last statement is completed with the rule, unreached (every input threw) without it.
