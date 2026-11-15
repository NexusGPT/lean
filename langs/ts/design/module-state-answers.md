# Another module's state and a build flag are world answers the search may set (p-reach-guards, 2026-11-15)

## What was missing
A module lean answers (a package or a path its loader does not load: React's `shared/ReactSharedInternals`,
`shared/ReactFeatureFlags` on a by-hand pair) gives each member read a handle, `module:<spec>.<name>`, deeper paths
for its members' members. That is right at load (schemas, decorators, constants). At run time such a member is the
other module's state (`ReactSharedInternals.T`, the current transition or null) or a build flag (`disableLegacyMode`,
`enableProfilerTimer`), and the handle was the only answer on every input: the path was not in `answered` nor in
`untyped`, and a recipe's world edits and world-kind sets skipped it (fake.mjs answer returned early). So a gate on it
never took its other outcome: on react#37104 (ReactFiberWorkLoop.requestUpdateLane) `transition !== null` was always
true and `if (transition.gesture) throw` always threw, and the changed lines past them were never reached.

## The rule
fake.mjs answer -> moduleState: a `module:` member path with no call in it, read while the unit runs (not loading), is
still the handle by default (the draws are unchanged), and is now a world answer the search may set: its world-kind
set and its world edits apply, it is entered in `answered` (the world search's menu) and in `untyped` (a meet may set
any primitive there: worldMeetChanges). A member the running statement calls (calledHere) stays a handle.

## Measured by hand
- react#37104 requestUpdateLane (bench pair: merge base vs PR head, scripts/byhand.sh): PASS-bounded "the condition at
  line 832 (`transition !== null`) never took its false branch" -> WITNESS (world search: `T.gesture = undefined`; the
  candidate's new DEV block reads `enableConditionalUseWarning`). Under the switch: PASS-bounded, as before.
- See the commit message for the other cases and the hard set.

## Limits
- Two module members that must move together (`T` null and a flag false) need two changes: the input search sets the
  compared one (meet), the truth-tested one only the world search sets.
- A member read at load: a handle, as before.

## Switch and test
`LEAN_BREAK=module-state-answers`. `tests/module-state-answers.mjs`: a module's state compared with null and its field
tested, and a build flag tested, each WITNESS; under the break PASS-bounded.
