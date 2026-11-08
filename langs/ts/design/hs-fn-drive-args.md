# hs-fn-drive-args: a drive argument's inner handles, restated as the argument's own

Lane hs-fn-drive, on c849e30449 (hs-drive-args rebased onto hs-fn-drive 2a2e0dbb2a). Pair
`tests/pairs/new_unit_test_drive_inner_args`; break row `hs-fn-drive-inner-args` (tests/break.mjs).

## The gap

hs-drive-args (design/hs-drive-args.md) restates each argument lean drew for a drive (`drive#<k>.arg<i>`,
`drive#<k>.call<j>.arg<i>`) as the literal of the reads the drive made of it, and admits such an argument where the
declared type admits lean's handle. An argument drawn by a declared type is often a record, not a handle: its fields
are drawn by their own types, and a field whose type is a service, or a member of a function expression's declaration
the reads did not shape (design/hs-fn-drive.md: `inputs.distance`, passed on to three.js's node methods), is a handle of
its own below the argument (`drive#0.arg0.account`, `drive#1.arg0.distance`). Two stops followed:

1. driveArgHandles took the top paths only (`DRIVE_ARG`), so a read of such an inner handle was a request no stub
   answers (`call drive#0.arg0.account.balance`, `get drive#1.arg0.distance.isNode`): `driveWorld`;
2. once restated, the record holding the inner literal (`{ account: { $input: … }, amount: 3 }`) printed by no value
   (fromRendered reads any `$`-key as a value of the world), so driveAdmitted refused it: `driveType`.

## The rule

- `driveArgHandles` also takes every handle the drive's draws named below an argument (`DRIVE_ARG_INNER`: the argument's
  path and one or more plain member steps): one more made handle of the case (worldOf), one more root of inputsOf
  (which restates an inner handle first, inside the literal that holds it), passed by name where lean's handle was.
- `driveAdmitted` reads an inner value the test restates (`$input`, a spy) as lean's handle (`fromRendered` `asHandle`):
  admitted where the declared type admits lean's handle drawn for an input (a service, a function, a class, an `any`),
  as hs-drive-args admits the argument itself. A plain-data field still is not admitted by a handle.

`LEAN_BREAK=hs-fn-drive-inner-args`: the top paths only, and an inner literal prints by no value, as before.

## The pair

`new_unit_test_drive_inner_args/candidate.ts`: `makeCharger(limit): Function` hands out
`(charge: Charge) => …` reading `charge.account.balance()` (`Account` is a service) and `charge.amount`.

| state | makeCharger |
|---|---|
| base 579101bce3 | refused (driveType: `Function` has no parameters) |
| head (hs-fn-drive + hs-drive-args + this rule) | test, missed none (`balance: vi.fn()` in the restated record) |
| LEAN_BREAK=hs-fn-drive-inner-args | refused (driveWorld: `call drive#0.arg0.account.balance`) |
| LEAN_BREAK=hs-fn-drive | refused (driveType) |
| LEAN_BREAK=hs-drive-args | refused (driveWorld) |

A gap left open (named for the lead, not this rule's): a named parameter type of a handed-out function that the unit's
reading met before comes back from handedParams as a `ref` the unit's draw shapes (`usedDefs`) do not hold, so gen.mjs
draws lean's handle for the whole argument (`(charge: Charge) => …` beside a `floor: Charge` of the unit's own). Lane
hs-jsdoc-types' a9312f8009 joins those defs; it is not on this base.

## Measured

three.js#35267~m3 by hand (the writer's path through `PointShadowNode.getShadowFilterFn`): with hs-fn-drive and
hs-drive-args, 36 caller calls reach the unit and every case stops at `get drive#1.arg0.distance.isNode`; with this rule
a test is proposed whose reached statements include the planted line 73. The lane's final.md has the numbers.
