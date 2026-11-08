# hs-drive-args: a drive's arguments, restated as the literals of the reads made of them

Lane hs-drive-args, on ff342b76f8 (`lane/w9fx`). Pair `tests/pairs/new_unit_test_drive_args`; break rows
`hs-drive-args`, `hs-drive-args-spies`, `hs-drive-args-faults` (tests/break.mjs).

## The gap

A unit that hands out a function (a returned visitor, a middleware factory, a filter function) gets its test from
lean's drives of that function (run.mjs driveOne; new-test.mjs handedBody, lane w9am). lean draws each drive's
arguments itself: `drive#<k>.arg<i>` for the first call, `drive#<k>.call<j>.arg<i>` for the later ones (fake.mjs
`drawn`, or the declared parameter types where the function's route is known: new-unit.mjs handedDraws). The writer
had no restatement for those handles:

1. a read or a call of a member of one (`get drive#1.arg0.depthTexture`, `call drive#0.arg0.area`) reached worldOf's
   surfaces as a request of no surface: "a request no stub answers by itself";
2. a function drawn as an argument (`drive#6.arg2#fn`, a middleware's `next`) that the driven function calls was the
   same request, since callbackCalls read callbacks from the unit's own arguments only;
3. a drive argument that is a handle the case already restates (an input `arg0`, a constructor argument `ctor0`,
   drawn from the unit's pools) stayed a `$fake` in the drive call: "an argument of lean's world";
4. once restated, a literal (`$input`) or a spy prints by no value, so `driveAdmitted` refused the call (`driveType`);
5. a drawn callback whose call lean's fake faulted (its seeded draw: `call <p>#fn`, then `fault <p>#fn`) has no
   recorded answer, so callbackCalls gave the whole case no callbacks.

## The rule

- **Drive arguments are handles of the case** (`driveArgHandles`, `hs-drive-args`): every fake a drive's own draws
  named (`drive<fn>.arg<i>`, `drive<fn>.call<j>.arg<i>`, cut to the driven function's formals) is one more made
  handle in worldOf, so its reads are input answers (inputOf), and one more root in inputsOf, so the test builds its
  literal: a member read is its value, a member called a mock with lean's answers in call order, a member held unread
  `{}`, a handle never read `{}`, as for an input handle. handedBody passes the literal by name where the drive passed
  the handle, and prints it by name wherever the drive's outcome holds it. A drive argument that is a handle the case
  restates already (its inputs, the receiver's, the world's made ones) is passed as that literal: lean's fake keeps one
  handle per path, so the unit's argument and the drive's are the same object, in lean's run and in the test.
  The drive's `this` and a handle drawn elsewhere keep their reasons.
- **Admission** (`driveAdmitted` AS_HANDLE): a restated argument stands where lean's handle stood, so it is judged
  as declared.mjs `member` judges lean's handle drawn for an input: admitted for a function, a service or a class type,
  never by the literal's own fields. A plain-data interface (`object` kind) stays `driveType`, as a unit's own
  argument of that kind is admitted only through a stand-in.
- **Drawn function arguments are spies** (`withDriveFns`, `hs-drive-args-spies`): callCase reads the case's callbacks
  from the unit's arguments and every drive's arguments; killsOf reads a mutant's replay the same way, so the
  comparison is like for like. handedBody names such a spy after the drive's path (`fn_drive_0_arg1`); a spy of a
  drive a stub runs (set aside, stubRunView) goes with that drive.
- **A faulted callback call throws in the spy** (`hs-drive-args-faults`): callbackCalls reads `fault <p>` right after
  `call <p>` as a call answered by lean's fault error (`fault: <p>`). The spy throws it
  (`mockImplementationOnce(() => { throw … })`, or the recorder's thunk), as a world stub restates a seeded fault as
  its own throw. Scoped to a drive's drawn functions (`drive#…#fn`): the same reading of a unit's own callback
  (`arg0#fn`) writes a test for tests/new-unit-test.mjs `reader`, whose check holds that no test is written there (its
  only test would be the faulted case), so that wider form is left to a lane that owns the check.

The case is re-observed on the literals (w9eb `answered-handle`, `input`) and the whole text passes the self-check,
so a literal that does not give lean's outcome drops its case.

## The pair

`new_unit_test_drive_args/candidate.ts`: `makeLabeler` (the handed function reads `shape.kind`, calls
`shape.area()`), `makeGate` (reads `ask.count()`, calls `next`), `makeRunner` (calls `task` inside a try, the catch
reached only where lean's fake faulted the call).

| state | makeLabeler | makeGate | makeRunner |
|---|---|---|---|
| base ff342b76f8 | refused: `call drive#0.arg0.area` | refused: `get drive#0.arg0.count` | refused: `call drive#0.arg0#fn` |
| rule | test, 5/5 | test, 5/5 | test, 4/4 |
| LEAN_BREAK=hs-drive-args | refused | refused | refused (`driveType`) |
| LEAN_BREAK=hs-drive-args-spies | test | refused | refused |
| LEAN_BREAK=hs-drive-args-faults | test | test | below the bar (line 32, the catch) |

## Measured (by hand: pr.mjs over the merge base and a local mutant commit, the cached install linked)

- n8n#41825~h3 `PublicApiRateLimitService.createEnforceLimitsMiddleware`: base `call drive#6.arg2#fn: a request no
  stub answers by itself` (on ff342b76f8: 56 driveWorld, 4 world). With the rule a test is proposed: 12 of 20 statements, missed
  none. The planted line 157 (in the `res.setHeader` statement at 155) is unreached: no draw takes
  `exceeded.length > 0` at line 144. So this is a proposed test, not a hit. Its sibling `createCountMiddleware`
  (same refusal on the base, 60 driveWorld) gets a test too: 5 of 10, missed none.
- three.js#35267~m3 `getPointShadowDepthFn` (through `PointShadowNode.getShadowFilterFn`): base `get
  drive#1.arg0.depthTexture: a request no stub answers by itself`. With the rule the next refusal is `driveType` on
  every case: `getShadowFilterFn` declares `@return {Function}`, a type with no call signature, so spec.mjs
  handedParams answers null and no drive of the returned function is admitted (true of a drive on plain values too).
  Past that, no case through the caller takes the branch at line 71 that reaches line 73: the one case that reads
  the renderer's flags reads `reversedDepthBuffer` as a truthy handle.
