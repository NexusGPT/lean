# hs-writer-stops: the writer's stops on new code, by the shape they read

Lane hs-writer-stops (2026-11-09) read the writer's stop on the hard set's new-code misses (hard-all-w9g7) and ran each by
hand on the writer's path (`check.mjs --parent <file>.no-parent --candidate <file> --unit <u> --n 30`, mutant applied).

## Rule 1: a restated handle handed to a spied callback is the test's literal

Shape: a unit hands one of its inputs (or the receiver, or a handle the world made) to a function it was handed: a
visitor's callback (`onCall(node, name)` with `node` the unit's own argument), a listener, an `onMatch`. lean draws
the function as a spy (lane w9am `callbacks`) and the input as a handle the test restates as the literal of its reads
(`inputArgs`, `input_arg0`). The spy's recorded call holds lean's handle (`{ $fake: 'arg0' }`); `handedBody` printed it
through `src`, which refuses a value of the world, so the case was refused (`usableCase` why `world`) and a statement
only that case completed fell below the bar, or the route fallback took a route that misses it.

The handle is the same object the test passes to the unit: in the spy's call it is that literal's name, as lane
hs-drive-args states a drive's argument (`inputArgs(form.args, driven)`). `handedBody` swaps the case's restated handles
(`c.handles`, else `inputHandles` of the arguments and the receiver's, and `c.made`) in each callback call's arguments
before printing them; a member of a handle (`arg0.x`) stays lean's handle, refused as before. The mutant replay
compares callbacks by lean's own record (`callbackCalls`), unchanged.

Pair `new_unit_test_callback_args` (visitNamed): base and `LEAN_BREAK=hs-writer-stops-callback-args` below the bar
(missed 7, 8); with the rule a test of 5/5 statements, self-check passed.

Measured: gemini#27631~h3 collectEvalCalls (planted line 233, holding statement 229 `onCall(node, helperName)`): before,
own route 8/9 (229 missed, the case refused `world`), callers route 7/9 proposed with 229 unreached; after, own route
9/9, self-check 6/6, 229 reached.
