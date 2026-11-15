# A function a top-level statement assigns to a member (lane q-outside, round 2)

## What was missing

`C.prototype.m = function (...) {...}` (react's FragmentInstance, node's internals, any pre-class JavaScript),
`Module.prototype.require = function (id) {...}` (a test setup's hook), `module.exports = async ({ github }) => {...}`
(a CommonJS script), `api.scale = (n) => ...`: the module's evaluation runs the assignment, not the function's body, so
the module unit does not hold the body and no unit lists the function (unitOf reads declarations and `const` bindings,
callbackUnits arguments of calls). Every edit in such a body was the deferred unit's ASK `unassigned:module-level
statement` / `exported property assignment`.

## The count

4 of the 50 deferred-sole files (q-outside scripts/files.tsv): react#35630 and #35641 ReactFiberConfigDOM.js (33 and 42
edits, all in prototype methods), cline#13816 apps/vscode/test-setup.js, gemini-cli#26355's lifecycle script; node's
webstreams files hold the same shape among others (mixed).

## The rule

`memberAssigned(fn)` (common.mjs): an arrow function or function expression that is the right side of `=` whose left
side is a chain of plain names (`a.b.c`), in an expression statement of the module's own code (the file's statement,
or one inside its top-level blocks and `if` branches, never inside a function), is a unit named by the member as
written and `=` (`FragmentInstance.prototype.blur=`, `module.exports=`: no declaration takes a name ending in `=`).
callbackUnits lists it as a callback (`form: 'callback'`, `call: null`, `assigned: true`), so lane B's capture wraps
the function where the assignment evaluates it (the assignment is unchanged: capture returns the function) and runs it
on drawn inputs; a body reading `this` is called on lean's handle as a free function reading `this` is. Two
assignments of one member are named in order (`@1`, `@2`) as callbacks of one key are. pr.mjs moduleCallUnits (rule C)
skips such a unit (it has no call).

## Measured by hand (pr.mjs --units, switch off -> on, user CPU of the run)

| file | off | on | CPU |
|---|---|---|---|
| cline#13816 test-setup.js | (deferred) ASK module-level statement | `Module.prototype.require=` WITNESS (`require("mocha")` returns the runner's interface; lint refused:untyped-js, lane B's verdict kept) | 9.1 -> 20.9 s |
| gemini-cli#26355 gemini-lifecycle-manager.cjs (added file) | (deferred) ASK exported property assignment | `module.exports=` NEW | 12.6 -> 45.8 s |
| react#35630 ReactFiberConfigDOM.js | (deferred) ASK module-level statement (33 edits) | `FragmentInstance.prototype.observeUsing=` WITNESS (reads the new flag); `...scrollIntoView=` ASK "every one of the 30 inputs threw at a guard" | 83.2 -> 157.5 s |

The cost is lane B's own work on the units it now has; on react's 6,566-line file two prototype methods cost 74 s of
CPU (the pass gives a file 300 s).

## Limits

- An assignment inside a function (an IIFE, an init function) is that function's code; a computed member
  (`obj[key] = fn`), a destructuring target: no unit.
- `Object.defineProperty(C.prototype, 'm', { value: function () {} })`: literal-callbacks' shape (a literal argument)
  holds it when the key path is plain.

## Test and switch

Pair `tests/pairs/member_functions` driven by `tests/member-functions.mjs` (5 checks: three WITNESS, one in a top-level
`if` branch, an equal rewrite PASS-proved; red before, red again under `--break`). `LEAN_BREAK=member-functions`: no
such unit.
