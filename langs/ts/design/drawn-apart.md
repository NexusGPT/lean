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
