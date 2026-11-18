# Edits outside every listed unit: a pseudo-unit's own hunks, and the deferred unit (lane hs-edits-outside)

## The gap

The ledger (ci/ledger.mjs routeChanges) gives an edit outside every listed unit to one of two units no declaration
names (design/w1f-module-units.md): the types unit `(types)` (a type-only edit, a directive comment) and the module unit
`(module)` (code the module's evaluation runs). Every other edit outside a listed unit was `unassigned:<class>` ASK: a
class field, a member of an object literal inside a function no listed unit holds, a top-level statement holding such
a token. And the typed reading (typed.mjs) decided a pseudo-unit only by its **whole file's** emit: pr.mjs left the
pseudo-units out of `typedChanges.units`, since the per-unit reading put a unit's parent *node* back and a pseudo-unit
has none. So a type-only edit in a file whose functions also change was ASK ("the emitted JavaScript differs in <the
file>"), though the type edit itself changes nothing that runs. On the 89 whole PRs (ledger of c71a3d6ff6, transpile
estimate, `measure/scripts/classify.mjs`): 228 compared files hold a types unit, 60 of them erased whole, 170 by the
types unit's own hunks.

## Rule 1: a pseudo-unit's own change is its own hunks

`ownHunksText(ledger, file, unit, parent, head)` (ci/ledger.mjs): the head's text with every hunk (git diff -U0, the
ledger's own) that holds an edit routed to the unit put back to the parent's lines. A hunk shared with another unit is
put back whole. A self-check guards the text: every hunk of the file put back must give the parent's text exactly, else
no text (and the unit is read as before). pr.mjs hands the text of each pseudo-unit of a file to the typed reading
(`typedChanges[].reverts`), and typed.mjs reads it as it reads a function unit's reverted head (`unitTexts`: both the
own-file pass `ownFirst` and the full reading; the reading store's key holds each text's hash). pr.mjs:728 already makes
a unit PASS-typed when `t.units[name].equal`.

**Proof obligation.** PASS-typed for a pseudo-unit holds when the head with the unit's hunks put back emits, under the
project's own options, byte-equal JavaScript (comments removed) for every file of the change's reach: the changed file
and every file that imports it, transitively, in either side's program (or every file, when a side declares globals).
Then the hunks change no JavaScript that runs, given the rest of the head; the rest of the head's changes are their own
units' (each read by its own lanes). A shared hunk put back whole makes the claim of the hunks together, which is still
a claim about code that does not run differently. The obligation is the existing per-unit one (typed.mjs, lane w9f),
with the unit's text given by its hunks instead of its node.

**Where the edit DOES change behaviour, lean says so** (pair `edits_own_hunks`): ids.ts changes a type alias that
model.ts (unchanged) reads under `emitDecoratorMetadata`; the types unit's own hunk put back changes model.ts's emit
(`design:type` String for Number), so the types unit stays ASK naming model.ts. `--break w1f-closure` (the changed file's
own emit alone) turns it into a false PASS-typed: the reach is what keeps it honest.

## Rule 2: the deferred unit

`DEFERRED_UNIT = '(deferred)'` (ci/ledger.mjs): an edit outside every listed unit whose syntactic class is `class field`,
`object-literal member`, `module-level statement` or `exported property assignment` and which neither the types unit
nor the module unit takes (its code runs only when a function or a class member runs) is the deferred unit's, one per
file; the edit keeps its class (`primary.deferred`). Its one reading is Rule 1's: PASS-typed when its own hunks are
erased (a field's type widened, `private` to `protected`, `as const` in a literal, a field declared `!:`), else ASK with
coverage `unassigned:<the class most of its edits hold>` and a reason naming every class and its count of edits, so the
DA outcome keeps the class (`proof/edits-outside-units`). An added file's deferred unit is ASK "new file" (no parent
emit), a deleted file's a removed row, as the other pseudo-units.

**Proof obligation.** As Rule 1. **Where the edit changes behaviour** (pair `edits_deferred`): limits.ts changes a field
initialiser (`limit = 10` to `20`) and a decorated field's type (its `design:type` metadata): the emit with the hunks put
back differs, so the deferred unit is ASK `unassigned:class field`, never PASS-typed.

## Rule 3: an instance field is its class's constructor's

An instance field's initialiser runs at construction (a base class's before its constructor's body, a derived class's
after `super()`). `fieldConstructor` (ci/ledger.mjs): an edit inside an instance field (not static, no decorator) of a
named class whose constructor is a listed unit on that side (`C.constructor`, common.mjs classMethodUnits: a constructor
with a body) is that unit's (`primary.field`). pr.mjs reads the constructor unit's own change by its hunks (its body's
and its fields', `ownHunksText`), so a field whose emit is unchanged is PASS-typed with it; otherwise lane B constructs
both objects and compares them whole (a WITNESS on `limit = 10` to `20`, its constructor's body unchanged: pair
`edits_field_ctor`). A function-valued field (a method written as a field) is the constructor's too: the object holds the
function, and lane B drives every function a unit hands out (exec/run.mjs drives; one it cannot drive makes the row ASK
callback-undriven, never a PASS: design/callbacks.md); runner.ts's changed arrow body is a WITNESS.

**Proof obligation.** The constructor unit's run is the construction, fields included: every own property of the object
constructed, a function-valued one driven, is compared. A verdict of no difference is lane B's (PASS-bounded, bounded by
its inputs) or the typed one (Rule 1). Under `--break edits-field-ctor` the three fields go back to the deferred unit.

## The order: a decided row first

Measured on the 20 whole PRs: most PRs stop at their time budget (or their worker is killed at its CPU cap), and the
pseudo-units come last in their file's units, so their rows were `skipped:budget` or lost with the worker though the
typed reading had decided them before any lane ran. pr.mjs now puts a changed unit the typed reading already decides (its
file's or its own change erased, or the types or deferred unit: no other reading) first in the run order, stably. Its
row costs no lane time. Pair `edits_typed_first` (`pr.args: --unit-budget 1`): the types unit PASS-typed, scale the one
the budget stops; `--break whole-files-first` (the order as before) red. (18 Nov) The typed-first sort itself
(`edits-typed-first`) is removed: whole-files-first already runs these units first, and on the stored records
(/root/fast/l17rec/b, 139 pull requests with such a unit) the sort moved them in 0.

## What no rule here decides, and why

- A static field runs at the class's evaluation, the module's; it is NOT given to the module unit: the module unit's
  run does not see a write to a class's own property (a scratch pair, `export class Limits {...}; Limits.max = 5` to
  `6` at module level, is PASS-bounded on c71a3d6ff6: no difference found, a false one; exec's module unit, not this
  lane's files, named for the lead). Routing a static field there would turn a change into "the same".
- A decorated field (its decorator runs at the class's evaluation too),
  and a field of a class with no constructor of its own (no unit lists its implicit constructor; common.mjs lists a
  constructor with a body only): the deferred unit's, PASS-typed when erased, else ASK `unassigned:class field`.
- A parse failure: no trustworthy tree on that side, so no unit and no emit of the edit to compare.

## Breaks (tests/break.mjs, driven by tests/hs-edits-outside.mjs)

- `edits-own-hunks`: no own text, the pseudo-units read by the whole file's emit as before: `edits_own_hunks` (types and
  module units ASK / run by lane B), `edits_deferred` (ASK), `edits_field_ctor` (Counts.constructor: lane B's theorem refused) and `js_unit` (counter.js's JSDoc-only types unit ASK) red.
- `edits-deferred`: the deferred unit's route removed, the edits unassigned as before: `edits_deferred` red.
- `edits-field-ctor`: an instance field's edit is the deferred unit's, as before Rule 3: `edits_field_ctor` red.
- `whole-files-first`: the order as before: `edits_typed_first` red (edits-typed-first is removed).
- `w1f-closure` on `edits_own_hunks`: the false PASS-typed above.
