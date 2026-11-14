# EXPERIMENT: a difference under an assumed guard (the lead, 2026-11-14)

Off unless `LEAN_ASSUME=1`. Built to be measured against "real inputs only", on the owner's word of 2026-11-14 ("When
unclear you can test multiple alternative simulatenously and decide after one which way to go").

## What it does

When no input takes the guard of a changed statement (the stop "the condition at line M never took its true|false
branch"), both versions run the first four drawn inputs again with that guard answered the outcome that leads to the
change. A difference there is returned as a witness whose `where.assumed` names the guard, its line and the branch.

## What it is not

No real input stands behind such a witness. The forced state may be one no run of the program reaches; the difference
may then be one no user meets. It is a question for the reviewer ("if this condition holds, the two versions differ"),
never a refusal.

## How it is decided (one round, the hard set, machine 2, parents live so the clean pull requests are run the same way)

- bugs gained against the same run with the switch off;
- new comments on the clean pull requests (a forced difference where nothing was planted): each is a false alarm.
Kept only with a gain and no false alarm; else removed in the same change that reports the figures.
