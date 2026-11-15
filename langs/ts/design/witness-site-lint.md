# witness-site-lint: a witness's advice is read from the lint of the units that meet its site

## What was missing

After lane B's WITNESS, check.mjs attaches to each witness whose site lies in the candidate file the advice of the
finding that covers that site (`w.where.advice`). It linted the whole candidate file for that, every unit of it
translated by the lint's lowering, once per witnessed unit, and read one finding per site. Measured on machine 1
(typescript-go#4493's checkout, `_packages/native-preview/src/api/async/api.ts`, 1,968 lines, unit
`Program.constructor`, the pull request's two test files passed as pr.mjs passes them): lane B ended WITNESS at 14.1 s;
`node check.mjs` on lean 5e72b5803f was then still in the whole file's lint when it was stopped at 1,500 s of wall
(24 CPU minutes); `lintFile` over the unit's own lines took 7.07 CPU s. In the pull request's run (lean 5e72b5803f with
the measuring aid) the worker was killed at its 1,560 CPU s deadline with this unit in flight, and every unit after it
was lost.

## The rule

The advice's lint reads the units that meet the witnesses' candidate site lines (`lintFile(candidate, ranges)`, the
form pr.mjs already uses to read a row's advice by its unit's lines). A finding lies in the unit that holds it, so a
finding that covers a site belongs to a unit that meets the site's lines: the lint over those lines holds every finding
that can be a witness's advice. With no witness site in the candidate file no lint runs (no witness's advice could come
from it).

## The count

It serves the checks-independent stops (proof/timeout, proof/cpu-bound) and the budget's files: a run whose worker is
killed while a witnessed unit lints a large file loses the units after it. typescript-go#4493 (odd half, machine 2
rs-b-full) holds 11 files whose last open piece is proof/not-reached detail budget; the bench run there was killed at
the worker deadline (11-slow-odd.log). How many files it flips across the 447 is not measured: it needs a bench run
(the lead's batch). Not every worker-timeout is this cause.

## Limits

- A finding that spans more than one unit (none is known: lint findings are made per unit) would be read only if one of
  its units meets a site.
- The lint result is the lint's own for those lines (lower.mjs lowerFile caches by ranges); the advice is compared with
  the whole file's on the test's fixture and by hand.

## Switch

`LEAN_BREAK=witness-site-lint`: the whole candidate file, as before. Test: `tests/witness-site-lint.mjs` (`--break`
must fail). The lines the advice's lint read are a property of the certificate object (`adviceLint`), carried by no JSON.
