# A spied callback an answer holds is the spy (lane p-hard-newunit, 2026-11-15)

## What was missing
The test spies each function lean draws for a parameter of the unit (w9am: `const listener = vi.fn()`). When the unit
stores that function in a collection of the receiver (`this.listeners.add(listener)`) and a later read answers the
collection (the unsubscribe function lean drives reads `this.listeners` again), the answer holds the spy's handle
(`{"$set":[…,{"$fake":"arg0#fn"}]}`). worldOf refused it: "the world answered a value no test restates". A spy is
declared with the case's other spies, after the input literals, so the literal could not name it either.

## Count
cline#15217 `apps/examples/desktop-app/webview/hooks/use-prompt-draft.ts` `PromptDraftCache.subscribe` (rs-b-full:
proof/new-code, "get this.listeners: the world answered a value no test restates"); the file has other open pieces
(restore, a deferred class field), so no file flips on this rule alone. cline#14417 `CloudSessionController.subscribe` has the same
shape in its stored row and stops earlier at a load closer.

## The rule
worldOf: a spied callback's handle inside an answer is held as the case's handles are (printed `$input`), vitest and
jest only. The case records it (`heldSpies`). inputsOf declares `const input_<path> = vi.fn();` first, before every literal.
handedBody names that spy by the same name and sets its answers on it (`input_arg0_fn.mockReturnValueOnce(…)`), where
spies get their answers. Its calls are asserted as before.

## Limits
node:test and mocha write spies by hand (a recorder): not covered (refused, as before). A spy whose answers name an
input literal is still configured after the literals, so its order holds.

## Switch and test
`LEAN_BREAK=held-spies`. `tests/held-spies.mjs` (2 checks; `--break` fails the first).

## Measured by hand (check.mjs --candidate, --n 30)
- cline#15217 `PromptDraftCache.subscribe` (8201a31d1e): held-spies off, no test ("30 call(s) … none a test can
  restate"); on, a test of 1 case, 3 of 3 statements, 2 of 2 mutants. It passes lean's runner model. Real vitest could not
  load it by hand (react is not installed in the partial checkout).
- Synthetic `Hub.subscribe` (the test): no test → 2 cases, 3 of 3 statements, 2 of 2 mutants.
- typescript-go#4642 async `API.runWithTemporaryFileUpdate` (the hard set's #4642~h3 unit): the Set `this.activeSnapshots`
  that the guard reads holds the spied `cb` too (an aliased draw). With stated-collections and held-spies, the written test
  reaches 5 of 11 statements (223, 228 added), against 3 with either switch off. Line 236 (the planted line) stays unreached:
  the next stop is the untyped answer of the generic `this.client.apiRequest<UpdateSnapshotResponse>()`, which
  Snapshot's constructor reads.
