# hs-stable-assertions: a kept case asserts what its inputs fix

The test writer (exec/new-test.mjs) asserts each kept case's outcome whole (`expect(f(args)).toEqual(<rendered value>)`),
and re-observation (lane w9eb) runs each case alone on the test's literals; a case whose outcome differs is re-drawn on
the run's value (lane hs-literal-redraw) or dropped. Three shapes make an outcome hold a value the test's inputs do not
fix. Each is read by its shape, never by a file, a repository or a unit.

## Shape A: an unstable leaf (`hs-stable-unstable`)

A leaf whose value two runs of the same case on the same inputs and the same version of the unit disagree on: a module
counter's id, a value an earlier case's run left in module state. The writer meets it at the self-check: the text with
every kept case fails at one case's value assertion, while that case's test alone passes (the value it asserts is the
one a run on those inputs gives). `stabilize` (writeRoute, before the case drop of lane hs-writer-route-fallback) reads
the failing run's value (runner model `Failure.actual`) against the asserted one; `typedLeaves` walks the two rendered
values, and where they have the same shape (keys, lengths, tags, types) each scalar leaf that differs is asserted by
its type (`{ $any: 'Number' }`, printed `expect.any(Number)`); a difference of shape is no leaf's and the case goes to
the case drop as before. The case is then `literal` (its mutants judged by its own test's run, as a re-drawn case's)
and the record lists `unstable` (each place, the first difference). Only two runs on the candidate decide: a leaf that
differs between the candidate and a mutant is never typed, so a behaviour difference stays asserted. Expect dialects
only (node:assert has no type matcher); at most REDRAWS rounds.

Before: the cases were dropped one by one until the rest passed; on a jest unit (no per-case module reset, lane
hs-call-time-load is vitest's) a counter in the outcome left one case, below the bar.

## Shape B: a value holding what no source prints (`hs-stable-unprintable`)

A value built from the test's own inputs echoes them back (a node graph keeps its raw inputs): on the test's literals the
run's value holds the test's spies (a member lean drew as a function), and the graph past render's depth bound is cut
(`$deep`) or meets itself (`$cycle`). The re-draw (redrawnValue) turned such a place into `{ $fn: 'run' }` (or kept
the tag), which holds the world, and the re-draw ended: the case was dropped. With `typed` (expect dialects) a function
the run made (not lean's handed-out function at the same place, which stays the handle the drives go through) is
asserted `expect.any(Function)`, a cut or a cycle `expect.any(Object)`; the leaves the literals fixed around it
(scalars, keys, lengths) are asserted by value. The runner model (exec/new-tests.mjs `expect.any`) read
`expect.any(Function)` written in the test's realm against a host function (a spy the runner model made) as no match:
`builtinOf` reads a native built-in constructor of another realm by its name (String, Number, Boolean, Function,
Object), as vitest and jest do (typeof, whatever realm made the value). The break row turns both off.

## Shape C: a handed-out function's effect

A callback the unit hands a call (`Loop(5, ({ i }) => ...)`) whose work is the calls it makes when run. Not built: see
final.md (the yardstick's callback is handed to a module of the repository, run at a NodeBuilder's build; no run of the
test or of lean executes it, so no trace holds its calls to assert).

## The checker's runner model

`facts.model_check` (harness/da/record.py) reads lean's own `check` (failed, world, passed, selected); it runs no
matcher of its own, so it refuses none of `expect.any`, `objectContaining`, `toMatchObject`, `toHaveBeenNthCalledWith`.
Lean's runner model already modelled all four; the change is the realm of `expect.any`'s constructor.

## Pairs

- `new_unit_test_unstable_field` (A): jest, `makeTag` returns `{ serial, label, big }`, serial a module count.
- `new_unit_test_handle_graph` (B): vitest, `nodeMaker` hands out a function whose node keeps its input, one member a
  spy, one a handle the literal restates as `{}`.
