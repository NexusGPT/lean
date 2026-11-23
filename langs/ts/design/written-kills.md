# The written test's kills (lane m-hard-survivors-written-kills, the lead's ruling of 23 Nov)

A test lean writes for a new unit passed, and its row said how many planted changes "it" killed. Two causes made that
say less than it seemed (out/wt of the lane, read on accca69ab1):
- nothing was planted in a pass-through to a collaborator or a construction from the input;
- the kill was lean's own replay of its cases against the change, not the written text failing (a thrown message
  asserted by `toThrow("<message>")`, a part of the message, passes against a change of that message).

## 1. Planting where nothing was planted (exec/mutate-hard.mjs, the counted table HARD_KINDS)
Four kinds, listed after every site of the other kinds (their indices unchanged); LEAN_BREAK=hard-kind:<kind>:
| kind | the change | equivalent (a survivor that is no weak test) |
|---|---|---|
| answer-dropped | a returned call on a member of an object (awaited or not) keeps its call and returns undefined: `(<call>, undefined as any)` | the answer is undefined on every input |
| collaborator-argument | an argument (not a literal: the literal kinds plant those) of a call on a member of an object, of a string, number or boolean type: + "x", + 1, negated | the callee ignores it and nothing reads the call's arguments |
| dropped-await | `await <call>` becomes `<call>` | not planted where equivalent: a returned await outside a try, an await statement whose value nothing reads |
| collection-element | in an array literal: the first element, and the second of a two-element entry, of a string, number or boolean type: + "x", + 1, negated; another first element swapped with the second | no input builds an element (an empty list): a gap of the inputs, not of the change |
A mutant is not type-checked in the mutant loop (as before), so `undefined as any` stands where the type does not admit it.

The collection case (item 4 of the ruling): the draws did hold a non-empty list; the writer keeps one case per statement
reached and one per killing case, and with nothing planted the empty list alone reached the one statement. With the
collection-element kind the non-empty case kills it and is kept: no change of the draws.
