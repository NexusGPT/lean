# hs-pair-typed-drives: the pair path drives a handed-out function on typed arguments

Lead lane w9g25. Rule commit on lane/w9g25 (exec/run.mjs mountSides). Break row `hs-pair-typed-drives`. Pair
`drive_typed_arguments`.

## The shape

A unit that returns an object holding a handler (a tool built by a builder, a listener registry, a plugin) hands the
platform a function the platform calls on typed arguments: `handler(input, ctx)` with `ctx: ToolContext`. Lane B
drives every function the unit hands out (design/callbacks.md), on three drawn arguments: on the pair path a fake or a
value of the unit's own pools per argument, by the seed and the path. A handler whose first guard needs a member of
its context (`if (!ctx.toolCallId) throw`) throws on a pool string, and a handler that destructures its input throws on
a boolean. Each argument draws on its own, so the one combination both guards pass is rare, and a drive whose first
call threw is not called again. On n8n#42438~h3 (callback-effect: the handler's `enqueueCaptureCandidate` call dropped)
the handler was drive #0 on every input and every call threw at its first guard on both sides; the 64-drive budget then
went to the seventy bound methods of the two zod schemas the built tool holds. The candidate-only path already draws a
handed-out function's arguments by its declared parameter types (new-unit.mjs handedDraws, lane w9am; the function's
own declaration when the route's type is Function or any, lane hs-fn-drive); no pair set the hook.

## The rule

- **run.mjs `mountSides`**: every side mounted for an input (never a side mounted aside for a hunk) sets
  `handedDraws(env, spec.handedParams)` with the candidate's spec, so both sides type the same route the same way and
  draw the same values. `driveOne` then draws `drive#k.arg<i>` by the declared parameter types where the function is
  found in what the unit returned (`env.handedRoot`), and calls a method on the value that holds it.
- A function found at no route (held by the module, handed to the world) keeps the drawn arguments, as before.
- The break: a fake or a pool value per argument, as before.

## Measured

- Pair `drive_typed_arguments`: a handler behind `Number.isFinite(input.value)` and `typeof ctx.runId === 'string'`,
  the edit dropping its `store.save` call. PASS-bounded before (no search move models the finiteness test), WITNESS
  after; PASS-bounded under the break.
- n8n#42438~h3's planted pair by hand: ASK callback-undriven before (every handler call threw at a guard), WITNESS
  after (67 s, 30 inputs): the drive's context is `{ runId: 'run-1', toolCallId: 'call-2', ... }` and the parent's
  handler runs past the guards where the candidate's does not.
- The 36-pair regression set (every pair named drive, callback, handed, handler, listen, escape, plus the lane's
  neighbours): see the commit.
