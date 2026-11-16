# A removed unit nothing names is decided (lane r3-removed, 2026-11-16)

Lean: `pr.mjs removedReferences` (lane/r3-removed be61f999c4, on lane/batch12). Checker: `harness/da/outcomes.py
no_reference` and `gone_pieces` (da lane/r3-gone-refs bdbe06a66a, on lead/batch4).

## What was missing

Lean writes a `removed` row for a unit the parent holds and the head does not ("present at the parent, absent at the
head"). Two rules can decide such a row:

- rule R (`hs-removed-through-callers`) holds it through the rows of the units that called it;
- the checker's gone_code holds it through a type check of its folder that ran on both versions.

A removal in a JavaScript file that no type check covers, with no caller row, stayed open: `proof/removed-unit`. The
447's stored rows hold 15 such files in 9 pull requests: 7 deleted files and 8 units removed from a changed file.

## The rule

On every `removed` row that no comparison holds, lean records what names the removed unit. That is three searches:

- its file outside its own text, at the parent and at the head (the reading rule R makes);
- every other tracked file of each side (`git grep -I -w -F`);
- for a deleted file, also the files that name the file by its stem.

Lean decides nothing itself. The checker decides the piece when no type check speaks for the file and every count is
zero: code that nothing names runs on neither side. The detail names the search. A reference, a failed search, or no
search keep the piece open.

## Switches and tests

- `LEAN_BREAK=removed-references` (lean): no field. Test: `tests/removed-references.mjs`, three cases (dead, kept,
  gone.js), red before the change and under the switch.
- `D3_BREAK=gone-no-reference` (checker): as before. Test: `harness/tests/test_gone_no_reference.py`, red before the
  change. `test_outcomes.py` passes 88 tests.

## Limits

- A name used only through a computed key or an `eval`'d string is not found by a word search. That is the reason the
  detail names the search.
- A unit lean cannot read as one name (a nested or computed unit) has `references: { unread }` and stays open.
