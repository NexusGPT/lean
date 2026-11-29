# A member drawn through a drive's argument is an answer of the world (drive-draws-answered, 29 Nov)

## What was read

The hard-set case n8n#41825~h3 (candidate 4's record hs167a): every value past its line 147 is a member of the request
the unit's handed-out function is driven with. exec/fake.mjs `answer` sends every `drive#` read to `drawn`, whose value
is listed neither in `env.answered` (no unblock move after a throw names it) nor in `env.untyped` (the truth changes
truth-answers and truth-falsy, and a compare's meets, read only untyped paths), and no recipe change at its path applies.

## The rule

In `drawn`, a member read through a drive's argument (`drive#k[.callj].argi.<member>...`) while the unit reads it: the
recipe's kind change at its path applies (as answer() applies it), then its edit (`edited`), and it is listed as
answered and untyped. What is drawn is unchanged. The argument itself (`drive#k.argi`) is left as it was.

## Measured (stand-in tests/fixtures/drive-draws/throttle.ts, --n 30)

- Alone: the same 26 tries as the base, "no change left", 10 of 18 statements. No gain alone.
- With drive-throw-unblock: 151 tries, 59 change a member of `drive#0.arg0`; try 49 (`world drive#0.arg0.null.spent :=
  fake`) takes a fresh target; still 10 of 18 (the next stop: `l.undo is not a function`). Off (LEAN_BREAK=
  drive-draws-answered, drive-throw-unblock on): 55 tries, none on such a member.

Switch `LEAN_BREAK=drive-draws-answered`. Test `tests/drive-draws-answered.mjs`. Edits exec/fake.mjs: the pairs suite
covers both paths.
