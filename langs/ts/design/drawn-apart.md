# Drawn apart (lane m-hard-survivors, 20 Nov)

The signature map pairs each parent parameter with a candidate one (exec/gen.mjs signatureMap), by name, or for a rename
by an equal written type. A parent parameter it cannot pair gets `from: null, drawn: true`: a parameter the change
removed, or one renamed AND retyped. On that parameter the parent runs on a draw of its own (parentDraws, then mappedArgs
at exec/run.mjs where the parent's call is wrapped), while the row records the candidate's input. Two sides' outcomes on
two different inputs show nothing of the change: neither a difference (WITNESS) nor an agreement (PASS-bounded).

**The rule:** such a row reads ASK, "the parent's parameter <p> was drawn apart: no input both sides ran on"
(drawnApart: the parameters and the verdict it had).
- The witness keeps both inputs: `args` (the candidate's, as before) and `parentArgs` (what the parent ran on), so it can
  be replayed.
- A parameter the change only adds is not this case: the parent takes none, and the map holds parent parameters only.
- LEAN_BREAK=drawn-apart: the rows as before.

**Found** on tests/fixtures/witness-inputs/widened of lane m-hard-survivors-args.
- On the stored rows of the 447, 80 WITNESS, 9 ASK, 3 PASS-bounded and 1 PASS-typed rows carry such a parameter.
- 31 decided files rest on one; 3 on such rows alone.

**Tests:** tests/drawn-apart.mjs.
- removed-param: ASK, its words.
- same-params: WITNESS (control).
- the witness keeps both inputs.

## The hunks one by one (the lead, 27 Nov)

The rule above speaks of the comparison of the parent with the head. A hunk pair (design/hs-hunk-witness.md) is another
comparison: the head with one hunk put back to its parent text, against the head. Both of its sides have the head's
parameter list, so both run on one input. Its difference needs that hunk and says so with one input and two outcomes.

Read on a missed case of the hard set (27 Nov): the constructor of a service, four parameters removed and one added,
six hunks. The row held eight witnesses, one of them at the planted line (by its site, from the parent against the
head) and two of hunk pairs; it read ASK, and nothing was said of any hunk.

Rule (pr.mjs saveOrHold, hunkPass, and the rule above; exec/hunk-pairs.mjs apartHunks):
- a WITNESS row whose signature map left a parameter unpaired on each side has EVERY hunk asked on its own, not only
  the hunks its record left with no witness (that record compared two inputs); the hunks the record gave a witness come
  first, HUNK_PAIRS at most, one hunk being enough;
- a hunk whose own pair is drawn apart too (the hunk that holds the parameter change) gives no witness: its pair reads
  `apart`;
- when a hunk pair gave a witness, the row stands as WITNESS on the hunk pairs' witnesses alone (the others compared two
  inputs and are dropped), its reason says both facts, and `drawnApart.hunkPairs` counts them; with none it reads ASK as
  before.
`LEAN_BREAK=apart-hunks`: the row reads ASK whatever its hunk pairs found, as before.

Test: tests/drawn-apart.mjs, pair retyped-and-body (a parameter renamed and retyped, and `x * 2` made `x * 3` two lines
below): with the rule WITNESS on the hunk at line 3, no witness from the hunk at line 1; with the rule removed ASK.
The project shape this changes: a function or a constructor whose change edits its parameter list and its body.
