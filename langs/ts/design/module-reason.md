# module-reason: a module unit's ASK row names lane B's cause

## What was missing

pr.mjs writes the reason of a row no PASS decides as `lanes.A.detail ?? lanes.B.reason`. On the module unit (`(module)`,
the top-level statements in init order) lane A does not translate and its detail is a fixed sentence (check.mjs: `lane A
translates functions; the module unit (the top-level statements in init order) is read by lane B alone`). Lane B's own
reason (a budget, a timeout, a harness stop) was never written, and the checker counted every such row
`proof/module-level` (harness/da/outcomes.py: `^lane A translates functions; the module unit`), a word that names no
cause.

Read on real cases: the 7 files `proof/module-level` held alone (3 even, 4 odd, rs-a-full and rs-b-full): by hand on the
base tree lane B's reason on each was `input 0: <side> budget: more than 20000 environment operations`, hidden behind the
sentence (the lane's dossier; load-trace-guard closes those 7).

## The rule

On a module unit's ASK row, lane B's reason leads and lane A's sentence follows (`<lane B reason>; lane A translates
functions; ...`). A row with no lane B reason keeps the sentence alone. Every other unit is unchanged.

## Who reads it

In the checker (read only here) one consumer keys on the sentence: `harness/da/outcomes.py` LEAN_REASON
`proof/module-level`, anchored at the start. A row that now starts with lane B's words takes the class those words name
(`input N: parent budget` -> `proof/input-budget`, `input N: timeout`, a harness stop); a row with no lane B reason stays
`proof/module-level`. No other file under `harness/` or `bench/` names the sentence (grep, the lane's `t1.log`); stored
records under `calib/records/` hold it as data.

## Count

It decides no file by itself: it moves each module unit ASK from `proof/module-level` to its real cause. On the 447
pull requests after load-trace-guard, the module units still ASK are not counted here (a bench run, the lead's).

## Switch

`LEAN_BREAK=module-reason`: the sentence alone, as before. Test: `tests/module-reason.mjs` (pr.mjs prReport on a
two-commit repository whose module's load makes 300,000 requests: the row's reason starts with lane B's budget; the
sentence leads under `--break`).
