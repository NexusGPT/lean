# no-run-change: a unit whose change runs nothing of it is not "never reached"

## What was missing

reach-row.mjs `reachRule` turns every PASS-bounded row whose change holds no statement lane B marks (`targets 0`) into ASK
"changed code the runs never reached: the change holds no statement lane B marks". Some such units change nothing that
runs: no changed line inside the unit at all (the ledger listed it), a separator after it (`}` -> `},` before an added
member), the `export` word. A comment or whitespace change inside a unit is the same kind; lane A usually proves those
equal first (PASS-proved), but not when it refuses the unit (an untyped JavaScript unit, a construct outside its subset).

Read in the 14 "no statement" files of the 447 pull requests (dossier section 4): 5 files, Checkmate#3304 and #3376 (no
changed line in the constructor), svelte#18637 x2 (a separator), cline#14078 (`export`).

## The rule

check.mjs computes, for a PASS-bounded row with no changed statement only, `cert.unitRunEqual` (exec/callees.mjs
`unitRunEqual`): the unit's own text as `unitText` prints it (comments and whitespace dropped, the comparison that already
names `unitTextEqual`), less its leading `export` / `export default` words, equal on both sides. `reachRule` keeps such a
row decided by that syntax comparison: verdict PASS-typed (the verdict of an emit byte-equal on both sides), reason "no
executable change: the unit's own text, comments, whitespace and its export word dropped, is equal on both sides". The
checker (harness/da/outcomes.py `lean_pieces`) counts PASS-typed as `proved-same`, checked.

## Count and CPU

5 files of the 141; by hand on the merge base and head files (narrow checkouts): 3 turn from ASK to PASS-typed
(cline#14078, svelte#18637 x2); the 2 Checkmate constructors give WITNESS on both sides by hand (lane B drives the
methods they hand out, the changed ones among them), so the rule does not apply there by hand; their own text is equal
(unitRunEqual true). CPU: two parses of the file, only for a PASS-bounded row with targets 0 (measured in the dossier).

## Limits

- The unit's own text only: a change of what it calls is the callee's row. A type annotation's change is not dropped.
- A row that reached none of several changed statements (targets > 0) is untouched.

## Switch

`LEAN_BREAK=no-run-change`: ASK, as before. Test: `tests/no-run-change.mjs` (2 checks; the export case fails on
5e72b5803f and under `--break`; the comment case is proved by lane A before and after).
