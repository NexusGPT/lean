# The value a receiver's collection was made to hold (held-values, 29 Nov)

## What was read

A hard-set case whose new unit hands out a function (a drive) guarded by the receiver's own WeakMap: the function asks
the map for its own argument, then works through the value it gets (a nested map's lookup, a store's call). The search
already makes the map hold the argument (design/collection-holds.md, design/member-holds.md: a change `this.<field>`
holds `<ref>`). A Map or a WeakMap with no value of its own then maps the argument to lean's handle `this.<field>[held]`
(exec/fake.mjs holdIn). On stand-ins of that shape (written in my own names) every such try was refused at the writer's
stubs gate: `call this.ledgers[held].get: a request no stub answers by itself`. Read in exec/new-test.mjs, two causes:

1. `this.<field>[held]` was no handle the stubs gate restates (worldOf `made` held the drive's arguments and the
   handles calls made, not this one).
2. A drive's case (handedBody) never stated a `this.<field>` holds change at all; the direct call's statement
   (member-holds' `heldThis`) gave a Map's key the value `undefined` (design/member-holds.md "Limits").

## The rule

- The stubs gate restates `this.<field>[held]` as one more handle: the literal of the reads the case made of it
  (inputsOf), when a request of the case reaches below it. The search run's changes ride on its case
  (`heldChanges`), since the writer's gate judges a searched case before the kept case carries its recipe.
- The direct call's holding gives the collection that literal as the value (no longer `undefined`).
- A drive's case states the holding after the receiver is built: the key is the drive's argument the change names,
  by its literal's name when it is a handle the test restates (`input_drive_0_arg0`), else a plain object declared once
  (`held_drive_0_arg0`) and handed to the drive by that name.

Nothing in it reads a name of a unit, a member or a package: a field is any identifier, the value path is the one
holdIn writes.

## What it does not do

- A Set, a list, or a Map that has values of its own: holdIn gives no `[held]` handle there; unchanged.
- A key that is a deeper place of an argument, or a drive argument that is neither a handle nor a plain object: not
  stated, as before.

## Measured (stand-ins, --n 30; raw outputs in the helper's folder, /root/fast/h0d-b2-*, h0d-b4-*)

- tests/fixtures/held-values/direct.ts `Desk.finish` (a method; the stand-in fx3): switch off 3 of 5 statements, 1
  case, 4 of 8 mutants killed, the search refused 32 tries; on 5 of 5, 2 cases, 5 of 8, 1 searched case kept.
- tests/fixtures/held-values/drive.ts `Desk.guard` (a handed-out function; the stand-in fx6): with both switches off,
  or held-values off alone, 5 of 7 statements, 4 of 9 killed; with both rules 7 of 7, 2 cases, 5 of 9. It needs
  design/drive-throw-unblock.md too: the held value's call answers a seeded fault on the search's run.

Ported to lane/h32-drive (candidate 4 + drive-draws-answered + drive-throw-unblock): the search run's changes ride on its
case from new-unit.mjs ownSearch.run and memberSearch.run (`heldOn`), not from the reach search. On the hard-set case
n8n#41825~h3 (trial hs169a on ebc39c8675) the tries that went further were refused "driveWorld: call
this.countingStores[held].get: a request no stub answers by itself": this rule is aimed there.

Switch: `LEAN_BREAK=held-values`. Test: `tests/held-values.mjs` (5 checks; under `--break` each switch fails one).
