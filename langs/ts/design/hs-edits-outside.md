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

## What no rule here decides, and why

- A class field whose initialiser changes what runs: a value field runs at construction (before the constructor body
  of a base class, after `super()` of a derived one), a function-valued field (`buildCheck = (x) => {...}`) is a method
  written as a field. Neither is a unit lean lists (common.mjs classMethodUnits lists methods and a constructor with a
  body); deciding them needs a unit that runs them (see final.md of the lane for the counts).
- A parse failure: no trustworthy tree on that side, so no unit and no emit of the edit to compare.

## Breaks (tests/break.mjs, driven by tests/hs-edits-outside.mjs)

- `edits-own-hunks`: no own text, the pseudo-units read by the whole file's emit as before: `edits_own_hunks` (types and
  module units ASK / run by lane B), `edits_deferred` (ASK) and `js_unit` (counter.js's JSDoc-only types unit ASK) red.
- `edits-deferred`: the deferred unit's route removed, the edits unassigned as before: `edits_deferred` red.
- `w1f-closure` on `edits_own_hunks`: the false PASS-typed above.
