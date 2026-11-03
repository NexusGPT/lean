# w9bh: the helpers-via-callers path (w9be) merged onto the shared head (w9as + w9bg + w9bb)

Lane w9be (`design/w9be-unexported-helpers.md`) was built on w9au (5d75668912). The head it merges onto (9168ebf6b2)
holds, on top of w9au:

- the hard-set ASK fixes (w9bb);
- the world stubs merged with the handed-out functions (w9as, `design/w9as-merge.md`);
- the scripts mechanism (w9bg, `design/w9bg-scripts.md`).

Git conflicted in `exec/new-test.mjs`, `exec/new-unit.mjs` and `tests/new-unit-test.mjs`. The deeper conflict is the
same one w9as met: w9be's caller cases have w9al's case shape, and the head's writer reads w9as's. The merge keeps
every mechanism of every side behind its own `LEAN_BREAK` and adds two of its own. Each place I had to choose is below,
with the merged behaviour.

## The shapes the sides disagreed on

1. **The case record** (new-unit.mjs).
   - w9be factored runNew's inline `caseOf` into `caseRecord`, so its `callerCases` builds the same record. But w9be's
     record is w9al's: `drives: !!observation.drives?.length` (a boolean), no `callbacks`, `world.trace` = the call's
     own requests, `pending` = the call's own.
   - The head's `caseOf` (w9as) has `drives: drivesOf(...)` (an array), `callbacks` when there are any,
     `world.trace = requestsOf(observation)` (the call's, then its drives', then the omitted forms'), and `pending` with
     the drives' armed work. The value is the one the call returned before the drives ran.
   - **Merged: one shape, the head's.** `caseRecord` is the head's record, `callCase` the head's rule for which call is
     a case: a call that asked the world is a case, under `new-test-world` only a callback-only one; callbacks read with
     `others` unless `new-test-world` or `new-test-callback-stubs` is on. runNew and `callerCases` both call
     `callCase`. So a case through a caller carries drives, callbacks and world stubs exactly as a direct unit's does.
2. **The caller's draw** (new-unit.mjs `callerCases`). w9be drew the caller with no `env.callAnswers` and no
   `handedDraws`. Merged: the caller is drawn as runNew draws a unit, both set from the **caller's** `spec.handedParams`.
3. **The writer's gate** (new-test.mjs `writeNewTest`). w9be's filter starts `if (c.drives || ...) return false`. On the
   head's array, an empty array is truthy, so it would refuse every case (the same trap w9as found in w9al's writer).
   Merged: the head's four gates (below), with the options the gates hand to `usableCase` / `handedBody` taken from
   the case's caller (`optsOf`).
4. **The mutant replay** (`killsOf`). w9be replays a through case from the caller's declaration and draw
   (`c.via.spec`, `c.draw`). The head adds the script branch (w9bg) and `handedDraws(env, handedParams)` (w9am).
   Merged: one loop. A script case replays the body. Any other case replays its own declaration and draw. Its handed
   draws come from the caller's `handedParams` when it has a caller, otherwise from the unit's.
5. **The test text** (`testText`). The head restructured the case loop into three bodies: script, handed, plain. w9be
   changed the import line (`importLine`), the `describe` title, and made `await` a property of each case
   (`c.isAsync`, the caller's async). Merged: the head's three bodies. The import line is w9be's, except that a script
   has none (each case imports the script). The plain and handed bodies await per case (`awaits = c.isAsync ??
   isAsync`), and a handed body's call names the caller (`viaOf`, through `optsOf`).
6. **The self-check.** w9be runs `runTests` once per caller binding and sums the results. The head uses `replaceAll`
   on the import and keeps a JavaScript script's extension. Merged: both.
7. **The refusal text.** w9be prefixed `through <callers>, ` to w9al's fixed sentence. The head's text is w9am's
   counted reasons in w9al's two forms (w9as item 10). Merged: the head's text, with w9be's prefix and its
   `through: {tried}` field on the record.

## The order (writeNewTest)

1. **A script's unit** (w9bg): `isScript`, so not exported. Its cases are the body's runs. `node:test` / `mocha`
   refusals and the "no run completed" refusal come first, as in w9bg.
2. **Any other top-level unit no export names** (w9be): `throughCallers`. Its cases are its exported callers' calls
   that complete its statements. This happens before any gate reads a case, because the unit's own calls cannot be
   restated by any test (the runner cannot import it). Its refusals (no exported caller; the callers tried and the
   first statement) return here.
   - A script exports nothing, so it can have no exported caller. If the callers came first, every script unit would
     be refused as "no exported function of its file calls it". That is the new break `new-test-through-order`.
3. **Every case, the unit's own or a caller's, meets the same gates in the same order** (w9as item 6):
   1. `inputHandles` (spied callbacks skipped);
   2. `holdsWorld` on the outcome without handles and spies;
   3. `new-test-drive-stubs`' each-lane rule, when that break is on;
   4. `worldOf` (spied calls out of the trace);
   5. `usableCase` / `handedBody` on `inputArgs`.

   The drive's reason comes first at gates 1–4, as w9as had it. For a through case, `usableCase` / `handedBody` get the
   caller's binding (`viaOf`), the caller's `handedParams`, `defs` and parameter names, and the caller's async
   (`optsOf`). `worldOf`, `stubsOf` and `callsOf` read only the case's world and arguments, which are already the
   caller's call. They need nothing more.
4. **A member** is refused by the member limit after its cases are read, as before both lanes.
5. The place (w9bg `sourceName`), the script extension (w9bg), the mutants (planted in the unit, replayed per case), the
   kept cases (`selectCases`), the bar (w9be: through callers, a statement no caller reached does not block; w9bg:
   `new-test-script-reach`), the text, the record (head fields plus `through`), the self-check.

## The record

The head's fields: `drives`, `callbacks`, `world`, `statements`, `mutants`, and `script` for a script. w9be adds
`through: {callers, tried, reaches}`. A through case counts its drives and callbacks in `drives` / `callbacks` as a
direct one does.

## New breaks and checks (tests/new-unit-test.mjs, fixture `fixtures/new-unit-test/through.ts`)

- **`new-test-through-cases`**: `callerCases` records the caller's call as w9be had it (drives a boolean, no
  callbacks, the call's own requests, no handed draws), and `optsOf` judges it with the unit's own declaration. Three
  checks, each a helper only an exported caller reaches:
  - `counterFrom` through `makeCounter`: the test drives what the caller returned (`const out = makeCounter(...)`,
    `out.next()`);
  - `readerAt` through `openDir`: the handed-out reader's file reads are `node:fs` stubs in lean's order, asserted;
  - `stampEach` through `tagItems`: the callback is a spy beside fake timers.
- **`new-test-through-order`**: the callers are looked for before a script's runs. Check: script.ts `send` is a script
  test with no `through`.
- Plain: two writer runs through a caller are byte-equal (`normalise` through `key`, w9be's fixture; `readerAt`
  through `openDir`, the merged one). The head's plain check does the same for a script (w9bg's fixture).

## What stays out

Everything each lane's note lists, plus:

- **A member caller** stays the member limit, as in w9be. Drawing class members as callers is not done here.
- **A script's helper called only by another helper of the same script.** It is a script unit (w9bg), so it gets the
  body's runs. It never goes to callers, because nothing in a script is exported.
