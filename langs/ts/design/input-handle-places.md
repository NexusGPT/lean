# A handle at any place of an input is the input's own (input-handle-places)

## What was missing

The writer keeps a case only when every handle of lean's world its arguments hold is one a test can declare as an input
stub (new-test.mjs inputHandles). The check accepted a handle's path only as `arg<k>` or `ctor<k>` followed by member names
that are identifiers; a handle held as a list's element (`arg0.items[0]`) or under a key that is no identifier
(`arg0./`) made the whole case refused as `world`, though its outcome is one the unit's own run produced and the stub's name
is made from any path (inputName). How often a case met such a handle depended on how deep the declared types were read:
lane d-hard-cause's union-not-a-level (0278e4637f) reads optional fields one level deeper, so lists of opaque elements
appeared where a handle stood for the whole field before, and cases the writer kept became refused.

Traced on a hard-set bug (a new controller method whose request parameter type has optional records holding lists): with
0278e4637f the reach search's 412 runs past the throw were all refused (`world`, inputHandles null on
`arg0.ctx.policyCleared.decision.checkErrors[0]`); the test kept 1 case and killed 0 of 8 mutants, where it kept 2 and killed
4 before. With the switch `union-not-a-level` off it keeps 2 and kills 4 again (lane dossier).

## The rule

A writer rule never removes a case for the place a handle sits in its input: a handle the input holds as a list's element or
under any member key is the input's own handle, declared by the name made from its path; a request below it is restated as
any input handle's (inputsOf parses member names and element indices). A handle that is no input's (an answer of the world,
a function, a cycle, a cut depth) is still refused as before.

## Limits

- A request below a handle under a key that is no identifier is not restated by inputsOf (it parses identifiers and element
  indices only); such a case is refused there, by that reason.

## Switch and test

`LEAN_BREAK=input-handle-places`: the identifier-only paths, as before. `tests/input-handle-places.mjs`.
