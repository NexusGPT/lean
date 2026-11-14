# The values that decide a test come from the test (the lead, 2026-11-14)

## The cause, counted

Quick check of 345 planted bugs (2026-11-14): 99 are not witnessed; in 50 the planted line never runs, about 45 of them
with one stop sentence, "the condition at line M never took its true|false branch". lean names the guard. The world
search then needs a value that takes the other branch. It reads such values from the guard: the string and number
literals written inside a target condition (`near`). Two forms of test gave it nothing:

- a regular expression: `/Windows/i.test(navigator.userAgent)` is decided by a string that holds "Windows"; no string
  literal says so;
- a helper: `if (!isWindowsDesktop())` is decided inside `isWindowsDesktop`, a function of the same file; the guard's
  own text holds no literal at all.

## The mechanism

The values that decide a test come from the test, whatever its form. In `unitBranches`, beside the literals of a target
condition: the strings a regular expression in it matches (regex-sample.mjs, each checked against the expression), and
the literals and regular expressions of the same-file functions the condition calls (2 calls deep, 6 functions at
most). They join `near`, the pool the world search and the input search already draw from first. Nothing else changes.

## Promises (tests/deciding-values.mjs)

| Promise | Test |
|---|---|
| a regular expression in a target condition gives a string it matches | `near.strings` holds a match of `/Windows/i` |
| a condition that calls a same-file function reads that function's literals and patterns | the helper's string and pattern are in `near` |
| a function the condition does not call gives nothing | its literal is absent |
| off, the pool is the pool before | `LEAN_BREAK=deciding-values` |

## Does not apply

A pattern with a lookaround or a backreference (the sampler returns none); a helper of another file (the callee reading
of the meets, CALLEE_HOPS, is a separate path); a value no literal names (a state another unit sets).
