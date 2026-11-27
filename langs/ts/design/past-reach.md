# past-reach: the search goes on past reach, aimed at what reads what the changed statement wrote (the lead, 27 Nov)

## The gap

The input search ends when every target is reached, and a resumed turn when its target is. A changed statement that
writes a local (a call on it, `seen.set(k, v)`; an assignment; a declaration) changes what the unit returns only where
that local is read afterwards. Where the two sides read equal on the reaching input, the hunk stayed "reached, no
difference within the bound".

Read on the pair `later_lookup` (the shape of a real miss of the hard set): the changed loop body is reached in 22
tries; the map it writes is read by a lookup inside a callback over a list a stand-in answers; that list is empty on
every input. An experiment that went on blind for 30 tries past reach found nothing: the tries were at places the
later read never touches.

## The rule

1. `guardChains` gives a statement target, under the tag `<tag>>`, the read chains of every later expression that
   reads a local the statement wrote (the root name of a call's receiver or of an assignment's left side, a declared
   name; never a parameter), with the chains of those expressions' containers (a loop's collection, a list callback's
   receiver). The element name of a list-method callback leads to the receiver's element, as a for-of variable does.
2. When the search would stop on reach while a reached statement target of a hunk with no witness (`goals`) has such
   chains, it goes on for at most PAST_REACH tries. The entries opened then order their changes with those chains
   first, and a change at such a chain is live on a leaf found inert before (the leaf was inert for reach, not for
   what is read past it).

A difference found past reach is read as any difference (`onDiff`): the search ends when the hunk has its witness.
Syntax only: no repository, package, unit or member name is read.

## An absent key

Read past reach on the pair: the loop writes its text under the id of an element whose type is not readable. The id is
a name a list callback unpacks and no gate compares, so it stays absent and the map's key is `undefined`; the later
lookup by an answered outcome's id never meets it. The mirror of the absent compared member (absentMeetChanges: a
gate compared an absent own value with values, and a held member absent on an input record takes them): a lookup by a
VALUE that misses a collection holding an absent key gives a pair marked `absentKey` (search.mjs meetPairOf), and a
held member absent on an input record takes the looked-up value. Switch `LEAN_BREAK=absent-key-join`.

Switches: `LEAN_BREAK=past-reach` (the search stops on reach, as before), `LEAN_BREAK=use-chains` (no such chains).

## Test

tests/past-reach.mjs, the pair tests/fixtures/past-reach/later_lookup.
