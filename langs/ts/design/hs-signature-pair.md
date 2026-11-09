# Per-side inputs across a changed signature (lane hs-signature-pair)

The construct: a pair whose unit's parameter list differs between the two sides (count, order, names, a destructured
object's keys). Lane B (exec/run.mjs runPair) draws one input from the candidate's declaration and ran it on both sides
by position. Where the list changed in a way no unchanged caller can follow, the parent took the candidate's arguments
at the wrong positions, threw at its first use of a shifted one on every input, and hid every later difference of the
body behind that throw. Example shape (n8n#42024~h3's): the base's constructor declares three more parameters before
`runProbe` than the candidate's, so `runProbe.registerActiveRunCountProvider(...)` (base line 826) throws a TypeError on
every draw, and the planted edit later in a listener (`this.sandboxService.invalidateCachedWorkspaces()`) is never
reached; the only WITNESS is the signature change, 108 lines from the edit.

## The rule

When the two declarations' lists differ (exec/run.mjs `sideSignature` reads both as written: an identifier's name, an
object pattern's keys, optional, rest, the written type's text), exec/gen.mjs `signatureMap` derives the parent's
arguments from the candidate's draw:

1. **A caller's view first.** A caller passes arguments by position (design/rename-interface.md). Where every shared
   position keeps its written type and both sides require as many arguments, an unchanged caller's call is a call of
   either side, and the positional comparison is that caller's: no map, lane B as before. A swap of two names of one
   type over one body (`diff(a, b)` to `diff(b, a)`) is a behaviour change for every caller, and its witness stands
   (pair `rename_parameter`).
2. **Otherwise by name.** Per parent parameter: the candidate's parameter of the same name gives its value; an object
   pattern takes the candidate's object pattern sharing most keys, and the keys only the parent reads are laid on it
   from the parent's own draw, not enumerable (so the argument graph both sides are observed on is the candidate's); a
   parameter neither side names on the other, paired in order with one the candidate alone names of the same written
   type, is a rename and takes its value; any other parameter the parent alone declares is drawn by the parent's own
   declared type (`parentDraws`: the parent's spec as declared, a generator seeded apart from the input's, handles named
   `parg<k>`; an optional one absent as the candidate's are).
3. **Total or not.** The map is not total when a rest parameter sits at another position on the two sides (the spread
   positions differ), when the parent's declaration cannot be read, or when a parameter only the parent requires has a
   type the program cannot resolve. Then the parent takes the candidate's draw by position as before, and the record
   says why.

The parent's call is wrapped where it is mounted (`mountSides`: the unit's `call`, so the drives, re-renders and the
search's changes reach it too) and in the environment programs' and races' own mounts (`sideRt`). The input both sides
are drawn, rendered and observed on stays the candidate's; only the parent's call takes the mapped list.

## The record

`bound.signature` (and the certificate's `signature`, check.mjs): `total`, `why` when not, `typesAgree` (every value the
parent takes from the candidate is of the type the parent wrote for it), per parent parameter where its value came from
(`from` with `by`: name, keys, position (renamed); or `drawn`: the parent's declared type, with `keysDrawn` for a
pattern), the candidate's parameters the parent does not take, and the comparison it ran. A witness on a total map is
the body's difference on inputs both sides declare, so its site and hunk are the edit's statements, not a missing
argument's first use.

## The verdict

check.mjs `mappedParameters`: a lemma lane A's theorem withholds as an interface change (`interface differs: ...`)
whose every part is a parameter's (its count, a parameter's name, type, default, optionality, the positional Dafny
parameter types a reorder shows), answered by lane B's witness on a total, type-agreeing map: WITNESS, with lane A's
ASK:interface reading kept in the certificate. A changed return type, `this` type or decorator, a map not total, or a
value of another type than the parent wrote stays ASK:interface. An adapter (check.mjs `adapters`, design notes on the
proof lane's adapters) still takes precedence: under one, lane B is not the adapted claim.

## Pairs, breaks, script

- `signature_pair_reordered` (two parameters of two types swapped, an optional one added, the same body),
  `signature_pair_parent_only` (a first parameter the candidate drops, read by the parent only),
  `signature_pair_keys` (an option object moved behind a new parameter, one key only the parent reads): WITNESS on
  93f902317f (the positional reading), PASS-bounded with the rule; LEAN_BREAK=hs-signature-pair: WITNESS.
- `signature_pair_later_edit` (the 42024~h3 shape: a constructor with a parent-only first parameter and a planted edit in
  a listener) and `signature_pair_witness` (a reorder and a sum's change): WITNESS either way; tests/hs-signature-pair.mjs
  checks that every witness stands at the edit's hunk and none at the parent's first use of a shifted argument.
- `signature_pair_swap_witness` (a reorder across types and a step change): check ASK:interface on the base, WITNESS with
  the rule; LEAN_BREAK=hs-signature-pair-verdict (or hs-signature-pair): ASK:interface.
- `adapters`: pick and shift only swap parameters of two types; lane B now agrees on the mapped pair (PASS-bounded, where
  it witnessed on swapped arguments, which that pair's own note called ill-posed); its check verdicts are unchanged.
- tests/hs-signature-pair.mjs: the map's cases, the two line checks, the not-total record, the verdict and its break;
  `--break` exits 1.

## Limits

- The candidate's own spec is read with the parent's reads merged by position (spec.mjs `usageFrom`); across a changed
  list those reads land on another parameter. Harmless to the map (the parent's own draws use the parent's declared
  spec), but the candidate's draw may carry a shape the parent's reads gave another position. spec.mjs is not this
  lane's.
- The class programs (programs.mjs runPrograms, for a method unit) call methods with the candidate's draws by position;
  a method whose list changed is mapped in lane B's draws only.
- No map across a changed `this` parameter, an array pattern, or a rest parameter that moved.
