# omitted-defaults: a changed default is searched with its argument left out

Switch `LEAN_BREAK=omitted-defaults`. Code: exec/new-test.mjs `survivorSearch` (the starts of a changed-default
survivor, and its first moves). Check: tests/omitted-defaults.mjs on tests/fixtures/omitted-defaults.

## What was read

A hard-set new-code case whose planted change is a parameter's default (`true` -> `false`). After the load fix
(load-coerced-names) its written test is stable and the same on both sides. lean's own changed-default mutant of that
parameter survives (`mutants.searched`: survivors 5, tried 51, memberMoves args 36 / fields 15, kept 0). Its cases pass
the flag (`false`) where the unit passes its first guard. The two cases that leave it out (one omits it, one passes
`undefined`) throw at that guard first, so the default never decides anything.

The survivor search (new-test.mjs `survivorSearch`) looks for a case that tells a survivor apart. Its starts are the
usable cases that complete the survivor's statement, `statementOf(listed, at, m.lines[0])`. A default sits on the
signature, before every statement, so no statement is found (`t` null) and the starts are the first usable cases in
order. Its moves are a start's world faults, the literals of the survivor's statement and its guards, and (M2)
literals for each argument. None of them leaves an argument out.

## The rule

For a surviving `changed-default` mutant:
1. when no statement is the survivor's (the default is on the signature), the starts are the usable cases that complete
   the most statements (the reader of the default is among them), at most SURVIVOR_STARTS;
2. its first moves leave each argument the start passed out (`set undefined`, so the parameter's default decides).
The writer's gates judge each run as any case's: `undefined` for a parameter whose declared type does not admit it is
refused (`declared-input`). No name is read; every parameter with a default is reached this way.

## Measured (tests/fixtures/omitted-defaults, `--n 30`)

- LEAN_BREAK=omitted-defaults: 7 cases, mutants 14 of 15 killed; the changed-default survives (searched: tried 1,
  kept 0). The one case that leaves the flag out finds an entry (`-> ""`).
- Part 2 alone (the moves, starts in order; first form): tried 10, told 0. The three starts were the first usable cases,
  none past the entry lookup (6 runs refused `declared-input`, 4 `same-observation`).
- The rule: 8 cases, 15 of 15 killed; the changed-default killed by `arg2 set undefined` (searched: tried 11, kept 1).
  The written test holds `self.open("main-shelf", "  padded  ", undefined)` -> rejects "no entry".
