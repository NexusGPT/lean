# literal-depth: a method of an object literal a call is handed is a unit

## What was missing

A function handed to a call inside an object or array literal is a callback unit (design/literal-callbacks.md,
common.mjs literalPath), but only when it is an arrow or a function expression. A method written with the method syntax
(`createRenderer({ createFragment() {...}, insert(parent, el) {...} })`) was no unit. An edit inside it was code outside
every listed unit: the deferred unit's ASK `unassigned:object-literal member` ("no unit lean runs holds it").

Read on batch 3 (813a562474), by hand with pr.mjs on the pull request's sides: of the 19 files whose open piece was
`proof/edits-outside-units` with an object-literal member, 17 are decided on batch 3 already. The 2 left are
svelte#18244 (methods of the literal handed to `createRenderer`) and gemini-cli#26338 (an arrow inside an array inside a
module literal). This rule covers the first.

## The rule

A method of an object literal is a callback unit when an arrow in its place would be one: the literal is a call's argument,
reached through property assignments with plain keys and array elements (common.mjs literalMethodPath). It is named as
literalPath names an arrow, the call's key then the path (`createRenderer()#0.createFragment`,
`many()#0[0]{name:'first'}.step`). Lane B captures it as the literal is made (exec/run.mjs literalMethodCapture, the same
in exec/new-unit.mjs callbackCapture). The method is written as the member `<key>: capture('<unit>', function (...) {...})`
at the method's own text range, with the same parameters and body, its place among the members, and the literal itself
unchanged. Then pickUnit calls the one instance on drawn inputs. The unit whose run on both versions states the edit is
the method itself.

A method that names `super` reads its home object, which a function expression does not have. It stays a method and no
unit, so its edit stays the deferred unit's.

## What was tried and removed

The first version also made a function deeper in a module literal a unit (`tool.subCommands[0].action`, the gemini-cli
shape). ci/ledger.test.mjs asserts that such a nested member is the deferred unit's row ("an unlisted (nested) object
member is the deferred unit's row"). It is green on 813a562474 and turned red under that version. That part is removed
and left for the test's owner to decide (see the dossier). gemini-cli#26338 stays open.

## Limits

- A method of a module literal is not covered: a direct member is literalMemberUnits', a deeper one the deferred unit's.
- A method inside a literal inside a function is that function's code, as for an arrow (an enclosing unit covers it).
- `fn.name` of the captured function is '' (an anonymous function expression), where the method's name was the key.

## Switch

`LEAN_BREAK=literal-depth`: no such unit; the deferred unit's ASK, as before. Test: `tests/literal-depth.mjs` (3 checks,
all red on 813a562474 and under `--break`).
