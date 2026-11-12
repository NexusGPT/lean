# hs-reach-joint: a condition that needs two sources set at once

Lane hs-reach-joint (2026-11-12), after hs-planted-reach and hs-reach-chains. The yardstick: the hard set's planted bugs
whose changed statement no input completes although every leaf move exists (svelte#17728~h1, cline#14501~h2,
n8n#42117~h2, cline#13974~h1, node#66154~h2, svelte#18330~h3, n8n#42766~h1), and the 38-PR run's rows "never took" /
"none completed it". Census, commands and every number: /root/lanes/hs-reach-joint/final.md.

## What the census says

The search keeps a change when that change alone reaches a target outcome no input reached (or, for a meet or an
unblock, runs more statements). A condition whose outcome needs two sources changed together is never taken when no
single part reaches a new outcome. On the hard set the last condition needs 1 source on 2 bugs (a platform object's
slot, a parser instance), 2 on 2 (svelte#17728, n8n#42766), 3 or more on 3. On the 38-PR run's 12 such rows: 1 source
on 9, 2 on 1 (three.js#35082 getFormat, reached since hs-planted-reach's member moves), unclear on 2. By hand, the one
two-source bug the search could not take apart was n8n#42766~h1; svelte#17728~h1's joint move is made and still equal,
for another reason (below).

## Mechanism (built): an instance of the tested class whose methods are the world's (exec/fake.mjs classAnswer `~own`)

Claim: an input of an opaque type (`unknown`, `any`) that a condition tests against a class (`value instanceof Date`)
may be an object of any subclass of it, and a subclass may override every method. The instance move (hs-planted-reach)
made a plain instance (`new Date()`), whose methods are the class's own: a condition on what the unit calls on it
(`isNaN(value.getTime())` against `Number.isNaN(...)`) parts only where the class test AND the method's answer hold
together. Once a plain instance of the class is at the leaf, changesOf offers `instance <C>~own`: a real instance of the
class whose prototype methods are own members answered by the world at `own:<C>.<method>()#k` (a handle, null, a text,
... of the untyped menu), and the world's moves then set those answers. lean's own reading of the value (a render, the
search's reading) calls the class's own function, so the record shows the instance as before and only the program's
calls are the world's. The change is climbed once (`climb`): its run is the first to consume the methods' answers, so
the moves on them are listed by its own entry.

Claim (with it): the conversions of an entry's run (search.mjs conversionChanges). compared.mjs changedConversions names
the reads a changed numeric conversion or ordered compare takes (key `getTime()` for `isNaN(v.getTime())`, with the
answers its family parts on: `lit:"abc"`, `lit:"1"`, `undefined`). The world search sets them on the draws alone; an
answer only a search change brings (a method of an `~own` instance) never took one. The input search's entry now lists
them for the answers its own run consumed, in the meets' tier, CONVERSIONS_PER_RUN at most.

What would prove it wrong: (1) a WITNESS whose recipe needs an `~own` instance where the parameter's type is not opaque
(the move is offered on opaque leaves only); (2) a hit lost through the tries the new moves take (the all-108 and easy
passes); (3) a record that differs between the sides only because a render called a method (the reading rule above).

Breaks: LEAN_BREAK=hs-reach-joint-own (no `~own` instance), LEAN_BREAK=hs-reach-joint-conversions (no conversion move
on an entry's answers). Pair: joint_own_methods (red on 6eda7b0171 and under hs-reach-joint-own). Measured:
n8n#42766~h1 PASS-bounded → WITNESS (3 tries); under hs-reach-joint-conversions PASS-bounded (151 tries).

## Found, not this lane's: svelte#17728~h1 is stopped by the environment kind, not a joint move

The joint the census names (`handled_at := this` AND `this` at place >= 1 of the path) is made by a joint try (built,
see final.md) and the run is still equal: the file is read under the `node` kind (vitest's default), so past
`at_idx !== -1` the code reads the global `document` and both sides throw the same ReferenceError. The tests that run
events.js declare `// @vitest-environment jsdom` (packages/svelte/tests/runtime-*/test.ts), and environment.mjs reads a
module's kind only from its own docblock, its sibling tests and matchGlobs. Under the jsdom kind (an experiment tree,
not landed) the base lean finds the witness in 7 tries with one move.

## Not built (the census's other shapes), each with the line of lean that stops it

- A record's fields a conjunction compares (cline#14501~h2): the conjuncts are branch outcomes, and a change that takes
  one is kept already when its condition is a target; the stop there is earlier: the token guard's typed `string`
  answered as a handle (observed.mjs revive).
- Two sources of independent objects (n8n#42117~h2: an id of an input list in a world list and a callee's result).
- Joint tries of two meet changes that name one object (two meet changes of one entry tried as one step, after each
  alone; a list part's element named by the path the other part re-points keeps an object of its own), with the list
  places of an object met in a lookup (hs-reach-chains's unlanded move): built, not landed (no measured gain: the
  census's joint on svelte#17728 is made and is equal for the environment reason above; its pair was not red, a split
  target the first part reaches alone climbs to the second under the break too). The patch:
  /root/lanes/hs-reach-joint/measure/unlanded-joint-places.patch.
