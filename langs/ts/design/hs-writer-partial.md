# hs-writer-partial: a case no source prints is dropped, not the test

## The gap

The test writer's last loop (`exec/new-test.mjs` writeRoute) selects the kept cases (`selectCases`: the statements
first, each killed mutant's first killer next, the cap) and only then prints them: `textOf(kept, { fresh })`. The
printer refuses a case whose world answers have no source (`inputsOf`: a member of a handle read both as a value and as
a handle, a member both read and called, read both as a value and through / coerced). Before, the first refusal ended
the route (`cover('no source for a case: ...')`): every other kept case was lost with it, and the record named neither
the case nor whether the others met the bar. Dev corpus (devfacts-w9g28): 4 units lost their whole test this way
(gemini-cli#26565, gemini-cli#27631 analyzeEvalSource, n8n#41990 decodeBody, n8n#42174), 3 of them on w9g24 too.

## The rule

The refusals are sound (a stub cannot be a value and a handle, a value and a mock, in one test), so a refused case is
never printed: it is dropped and the record says so. Every refusal `inputsOf` makes reads one case's own
`worldAnswers` (the tree it builds is the case's), so a case refused in the set is refused alone too.

When `textOf(kept)` throws:

1. every usable case is printed alone (`refusedAlone`: `textOf([c])`, print only, no run);
2. each one refused is out of `usable`, so the selection made again never takes another refused case (one round,
   not one per refused replacement);
3. the kept ones among them are the test's losses: `dropped: [{ case, reason }]` on the record (the proposed test,
   and the coverage answers below the bar or failing the self-check); the usable ones refused in all are counted
   (`unprintable`);
4. a mutant one of them killed is replayed on the cases left (`killsAgain`, the self-check case-drop's), the cases are
   selected again from the ones the test held (`selectCases(..., { from, extras: false })`), and the loop runs again:
   the same bar (`missed`, from `reachedAny`: a statement only a dropped case completed refuses the test), the same
   self-check. Below the bar the answer is the existing coverage one, the dropped cases' count and first reason in its
   text beside the statements (`droppedNote`).

When no kept case is refused alone (the set refuses as a whole: a stub shared across cases), or every usable case is
refused, the text's refusal is the answer, as before.

## Why print at the failure, not before the selection

Asking the printer about every usable case before every selection costs a print per case on every unit, and changes
nothing for the units whose kept set prints (nearly all). Printing alone only once the kept set has refused leaves those
units byte-equal to before and costs one print per usable case once per refusal; the selection made after it sees only
printable cases, as one made before the selection would.

## Measure

Pair `tests/pairs/new_unit_test_partial_print` (candidate-only): a `Chunk` type declaring `toString`, so a drawn Chunk
handle's `toString` is read (typed member) and called. `label`: the refused cases complete nothing the printed ones do
not: a 2-case test, `dropped` 2 (the 2 kept cases it lost). `decoded`: lines only refused cases complete: coverage
answer naming lines 14, 15 and the dropped cases' reason. Base 6c4bf8219a: no test for either (`no source for a case`);
`LEAN_BREAK=hs-writer-partial`: the same. The corpus units by hand: final.md.
