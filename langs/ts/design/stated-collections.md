# The written test states a receiver's Set (lane p-hard-newunit, 2026-11-15)

## What was missing
A class member drawn on an object of its class's prototype reads a field typed `Set<T>`; lean answers it with a Set of
drawn elements (gen.mjs `set`: `<path>{k}`), and the search may let the Set hold one of the call's own objects
(design/collection-holds.md: `this.live.has(item)`). The test writer restates the receiver as a literal
(`Object.assign(Object.create(C.prototype), input_this)`), but two gaps kept such a case out of the test:

1. A Set's drawn elements are handles named `<path>{k}`. heldHandles (lane hs-receiver-fields) restates the handles a
   value holds below its read (`<path>.`, a Map's `<path><vK>`, `[`, `(`, `#`), not `{`. The answer
   `{"$set":[{"$fake":"this._tracked{0}"}]}` was refused: "the world answered a value no test restates".
2. A Set that holds an argument prints it by name (`new Set([input_arg0])`), but inputsOf declared the literals by path
   length only (an inner handle first), so `input_this` came before `input_arg0`: the test threw "Cannot access
   'input_arg0' before initialization" on re-observation and the case was dropped.

Traced on typescript-go#4642's `API.runWithTemporaryFileUpdate` (writer, candidate only): 29 cases reaching past the
`!this.activeSnapshots.has(baseSnapshot)` guard refused on (1); after (1), 3 dropped on (2).

## Count (file level, scored results rs-a-full + rs-b-full)
Files whose last open piece is a receiver collection no test restates: 2 (three.js#34368 `src/renderers/common/Textures.js`,
typescript-go#4642 `_packages/native-preview/src/api/sync/api.ts`); in 1 more as one piece of several (n8n#42505, a Map).
Hard set: typescript-go#4642~h3 and #3436~h3 read the written test of such a unit.

## The rule
- heldHandles: a handle named `<read path>{k}` inside the answer of a read is that read's own, as a Map's value is: one
  more made handle, restated as the literal of the reads the case made of it (none: `{}`), printed by name in the Set.
- inputsOf `heldFirst`: the literals are declared so that one another literal holds by name (`$input` inside an answer
  of its reads) comes first; otherwise the order is the one before (an inner handle first). A cycle keeps that order.

Both feed the gates the case already had: it is re-observed on its literals (w9eb) and kept only where the test's own run
gives lean's outcome; the self-check runs the test.

## Limits
- The Set's elements are literals of the reads the case made of them; identity beyond that (an element that must be
  the same object as a later answer) is the re-observation's to refuse.
- A Map whose keys are handles (`<path><kK>`) was already below the read; a WeakSet / WeakMap is drawn empty and holds
  only what collection-holds adds (an input, by name).
- typescript-go#4642's async `runWithTemporaryFileUpdate`: the cases that reach the whole body still stop at a second
  gate (the callback `cb` is handed a Snapshot that holds a function; callbackCalls refuses a spy for it): not this rule.

## Switch and test
`LEAN_BREAK=stated-collections` (both parts). `tests/stated-collections.mjs` (4 checks; `--break` fails the first).

## Measured by hand (check.mjs --candidate, --n 30, off = LEAN_BREAK=stated-collections)
- three.js#34368 `Textures.dispose` (PR head a2999c243c): off no test ("46 call(s) ... none a test can restate");
  on a test of 5 cases, 5 of 9 statements, 8 of 14 mutants killed.
- typescript-go#4642 sync `API.runWithTemporaryFileUpdate` (24080ea56d): off 3 cases, on 5 cases (same 3 of 11 statements).
- typescript-go#4642 async `API.runWithTemporaryFileUpdate`: alone, the refusals move from (1)/(2) to the next gates; with
  held-spies (4cb45057ca) the written test reaches 5 of 11 statements, against 3 (see design/held-spies.md).
