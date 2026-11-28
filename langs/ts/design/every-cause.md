# A difference names every changed block that causes it (the lead, 2026-11-14)

## The cause, counted

Hard set, bench of 2026-11-13 (86 of 108): 5 of the 21 unreported bugs have a witness whose comment stands more than
5 lines from the planted line (`witness/wrong-line`). In each, the unit holds the pull request's own changes and the
planted one, and the difference lean observes depends on more than one of them.

Two rules of exec/run.mjs attributionFor gave the difference to one block, and not the planted one:

1. the block of a site was read at the first line of the site's statement. A return written over five lines whose
   third line changed was "in no block", so the difference went to the search below;
2. the search gave the difference to the first block, in the order the input ran them, whose reversion changes the
   candidate at the site. Every later block that also changes it was silent.

On a real pull request this is the reviewer's case: two changes move the same result, the finding stands at the first,
and the second (the fault) has no comment at its lines.

## The mechanism

- A statement that holds a changed line is changed: the site's block is the block any line of the statement lies in.
- A difference names every block that causes it. On an input that ran more than one block of the unit, each block is
  put back in turn (one single-side run each, at most 8 per input, the first 4 differing inputs of the unit). Every
  block whose reversion changes the candidate at the site is a cause: `where.hunk` is the first as before,
  `where.causes` lists the others. A block that is a cause is a witnessed block in the unit's record.
- The checker writes one record per cause (harness/da/record.py), each at its block.

## A new difference (the lead, 28 Nov)

The causes are read on the first four differing inputs of a unit. In a unit whose result differs on every input
through one block (a pull request's own change), those four are the first draws. An input the search builds far
later, on which ANOTHER block also changes the same result, shows a second difference inside the same returned
value, behind the field's first difference: the site is already held, its block is the first one's, and the
difference is dropped. Read on a real trace with the measuring aid (28 Nov) and on the pair `behind_first`.

- A differing input whose difference is NEW for the unit (its sites, and the paths inside the outcome at which the
  two sides differ, never seen together on an earlier differing input) and that ran a block with no witness yet has
  its every cause read too: at most NEW_CAUSE_INPUTS such inputs a unit, each within the reversions' own bound.
- A difference at a site already held that names a block with no witness yet (its block or one of its causes) is a
  site of its own (`where.opens`: those blocks), and past the sites' cap it is held as a block's first site is.

Switch `LEAN_BREAK=new-difference-cause`. Test `tests/new-difference-cause.mjs`.

## Promises and their tests (tests/every-cause.mjs)

| Promise | Test |
|---|---|
| a changed line inside a multi-line statement makes that statement's block the site's | pair `span`: the return's block is the site's, by `site` |
| every block whose reversion changes the difference is named | pair `span`: the earlier block is in `causes` |
| a block whose reversion changes nothing at the site is not named | pair `inert`: a renamed local is no cause |
| off, the record is the record before | `LEAN_BREAK=site-span,every-cause`: one block, the first, no `causes` |

## When it does not apply

One block ran: nothing to separate. A reversion that breaks the code (a block that declares a name the others use) is
no cause by itself, as before. Past the bounds the difference keeps its one block.
