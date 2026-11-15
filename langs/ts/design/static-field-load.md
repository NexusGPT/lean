# static-field-load: a class's static field is the module's evaluation

## What was missing

The ledger (ci/ledger.mjs treeReading) marks every token of a class's members as code the module's evaluation leaves to
a later call, so an edit outside every listed unit inside a member goes to the deferred unit (DEFERRED_UNIT), whose one
reading is the typed reading of its own hunks: a changed emit is ASK "code outside every listed unit that runs only
through a later call". A static field's initializer (`static description = '...'`, `static flags = {...}`) and a static
block do not wait for a call: they run when the class is defined, at the module's evaluation. Such edits were left with
no reading that could decide them.

Routing them to the module unit alone was not enough: lane B's module observation (exec/run.mjs observeModule) renders a
class as its function handle, so a changed static value compared equal: PASS-bounded with both changed statements
reached, a false pass (tests/pairs/static_field_load under LEAN_BREAK=static-field-observed).

Counted on the 447 (rs-a-full + rs-b-full, file level): 52 files are open with the deferred unit as their only open piece
(21 class field, 23 object-literal member, 7 module-level statement, 1 exported property assignment); by the head's
syntax at the changed lines (scripts/defshape.mjs), 5 of them hold static fields alone (n8n#42117 apply.ts, apply-selection.ts,
promote.ts, promote-selection.ts: oclif `static override description`; n8n#42251 import.ts: `static flags`), and 4 more
hold a static field beside other deferred code (Checkmate#3959 x3, n8n#41805).

## The rule

1. Route (ci/ledger.mjs staticOwner): a static property declaration of a class, and a class static block, take their
   class's own flag, as a decorated member does (a function they hold still runs later: its body stays deferred). An edit
   whose every token is then evaluated is the module unit's.
2. Observe (exec/run.mjs classStatics): the module observation holds `statics`, for each class the module binds or
   exports its own data properties (not its methods, not `length`, `name`, `prototype`), rendered, by the binding's or
   export's name; compared as the bindings and exports are. A difference is a witness at field `statics`, naming the class,
   the key, both values and the statement that defines the class.

## Limits

- Static methods are units of their own (common.mjs classMethodUnits); their values are not observed here.
- A static value lean renders as a handle (a function, a world value) compares by its place, as an export does.
- An instance field of a class with no constructor stays the deferred unit's (no unit constructs it): not this rule.

## Switches

`LEAN_BREAK=static-field-load` (the route), `LEAN_BREAK=static-field-observed` (the observation). Test:
`tests/static-field-load.mjs` (pairs static_field_load, WITNESS; static_field_same, PASS-bounded); `--break` turns each
switch off alone and each turns static_field_load red.

## Measured by hand

`pr.mjs --units '<file>::(module),<file>::(deferred)'` on a checkout at the pull request's head, LEAN_BREAK=static-field-load
then on: n8n#42117 apply.ts and promote.ts (deferred) ASK `unassigned:class field` -> (module) WITNESS (the changed
`static override description`, seen in the trace: the class extends a package class, so the static's write is a request
of lean's world, `set module:@oclif/core.Command.description`), reach 2 of 2 on each.
n8n#42251 import.ts: (deferred) ASK `unassigned:object-literal member` -> (module) WITNESS (the changed
`Flags.option({ description })` call inside `static flags`, in the trace), reach 2 of 2.
