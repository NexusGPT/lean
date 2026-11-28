# method-kinds: a method only one primitive kind has names the kind of its receiver (the lead, 28 Nov)

## The gap

A value whose type lean cannot read is lean's handle: a parameter typed by a module that is absent at the checkout, an
untyped answer of the world. The handle answers every member and every call, so a run goes on past
`lastChange.text.charAt(i)`. The test restates the handle as a literal built from the reads lean recorded, an empty
record where nothing told a kind; there the call throws, the re-observation (lane w9eb) drops the case, and the
statements past the call are in no test.

The search had a kind move for a read that a KIND TEST names (`typeof x === "string"`, `Array.isArray(x)`: search.mjs
meetMarks, lane m-hard-ask-typeof-kind): the read is probed, a handle met there may take a value of that kind. A read a
METHOD names had no move. Read with the measuring aid on a trace of the hard set (28 Nov): a new method whose parameter
is typed by an absent module; of 27 tries, 6 ended on a member of undefined, 2 on "charAt is not a function" (the
search had made the text a list), none held a text; the written test reached 5 of 36 statements.

## The rule

exec/search.mjs meetMarks: the receiver of a call of a method that only texts have (`charAt`, `trim`, `startsWith`,
`split`, ...) or only numbers have (`toFixed`, `toPrecision`, `toExponential`) is probed as a kind test's read is
(`state.mq`). A handle met there may take a value of that kind: the same change as a kind test's (worldMeetChanges,
KIND_SETS: the text `"lean"`, the number 1), in the meets' tier and budget.

The method names are read from the language's own prototypes when the module loads (`String.prototype`,
`Number.prototype`), before any code under check runs. A name another built-in prototype holds too (`slice`, `includes`,
`at`, `indexOf`, `toString`) names no kind. The texts' markup methods of the language's annex B (`link`, `bold`, `sub`,
...) are left out: plain words a program's own classes use for their methods.

Not inside an optional chain (the probe would end the chain's short cut) and not on `super`. A value lean did not make
(a drawn record, a typed input) is never changed: only a handle is met (kindMeetOf).

Syntax and the language only: no repository, package, unit or member name of a program is read.
Switch `LEAN_BREAK=method-kinds`.

## With reobserved-reach

On a new unit the try that holds the text completes statements a case on the handle completed first; that case is
dropped by the re-observation. design/reobserved-reach.md opens those statements again; without it this rule's try is
no case of the test.

## Test

tests/method-kinds.mjs on tests/fixtures/method-kinds (3 checks; `--break` fails the first two). Measured on the
stand-in: without the two rules the written test reaches 5 of 10 statements and kills 9 of 22 mutants; with them 9 of
10 (line 28 needs the set of the receiver to hold the text's last character) and 14 of 22.
