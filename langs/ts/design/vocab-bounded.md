# A theorem refused on vocabulary alone: lane B's rung, only where the inputs take the same shapes (lane m-hard-ask, 23 Nov)

## The gap

When spec/theorem.py refuses because the two sides' vocabulary differs, check.mjs answered ASK whatever lane B found. The
vocabulary differs when:
- the candidate's scope names a callee the parent lacks ("scope lists X, which the parent does not define").

(Narrowed on 23 Nov.) A refusal that says a prelude block differs ("prelude block X differs between parent and candidate")
or that an opaque block calls a function that differs is NOT vocabulary: the callee's behaviour changed, and lane B's
draws may miss the inputs where it does (pair opaque_statement_callee: the callee differs on one input in 104,729; the
wider first form of this rule read it PASS-bounded, where its expected verdict is ASK). Such a refusal keeps ASK, as
before this rule, and so does a row whose refusals mix the new-callee words with a differing callee.

The reader helper's count of 23 Nov: 15 such rows, 13 with lane B PASS-bounded.

## The rule (the lead's three cases)

Lane B's rung stands only when all of these hold:
- the refusal is vocabulary alone, with no adapter;
- lane B's rung is PASS-bounded or PASS-decided;
- every input lane B compared was given alike to both sides (sameArgument: drawn apart 0);
- the inputs compared reach the compared floor of the inputs drawn (exec/run.mjs comparedFloorOf, COMPARED_FLOOR);
- the unit's INPUTS take the same shapes on both sides: the declared shape of every parameter, nested members included
  (exec/spec.mjs specOf ... .params), is the same on each side.

When the shapes are the same, the differing block is one of: a callee, an opaque block, a shape used inside the body, or
a shape of the result. Lane B ran that code (case 3). The row says: "same on the N input(s) drawn, each given alike to both
sides (the inputs take the same shapes on both); the proof refused: <the theorem's words>". The result carries
`vocabularyRefused: { compared, drawn, floor, theorem }`.

Otherwise the row reads ASK, as before:
- case 1: an input shape only ADDS members. No drawn input held the added members, and lean has no form on this path for a
  candidate that accepts more. The WIDENED rule of the args lanes, not in 41b, reads a difference shown on inputs the parent
  rejects; here nothing differs.
- case 2: an input shape removes or changes a member.
- a changed signature, an adapter, or inputs under the floor.

A WITNESS from lane B stands in every case, as ever (the witness path returns before).

## Switch

LEAN_BREAK=vocab-bounded: ASK, as before.

## Test

tests/vocab-bounded.mjs, five cases:
1. an input shape gains a member: ASK;
2. an input shape loses a member: ASK;
3. a new callee, the same results: PASS-bounded with the words;
4. a new callee whose results differ: WITNESS;
5. a signature change: ASK.

## The open half: case 1 (an input shape that only adds members)

It stays ASK until the args lanes with the widened form are in a candidate. Building it needs:
1. lane B draws inputs that HOLD the added members (the candidate's shape), not only inputs given alike to both sides;
2. the count of agreeing inputs of the parent's shape, as the args lanes keep it (agreedArgs, then the row's
   oldInputsDrawn), which the checker reads as same-on-old-inputs only when above 0;
3. those lanes (7ca9a6dc36, 395753f5cf, cee8bab927) merged first.
