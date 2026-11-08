# Paired leaves and record element draws (lane hs-paired-leaves)

The reach search (exec/search.mjs `changesOf`, `searchInputs`) changes one leaf of an input per move. Two relations
cannot be expressed that way. This note names the two shapes, gives the census counts, and describes the one mechanism
built for each.

## Census (the PASS-bounded rows of the two base runs)

Sources: every PASS-bounded `lean_rows[*]` of `hard-all-w9fs-225fd49646-dae96d5fa154-1` (45 rows, 29 instances) and
`s75-w9fs-225fd49646-dae96d5fa154-1` (26 rows, 12 instances). For each row, the unit's text at the instance's `commit`
was parsed with a syntax census (`/root/lanes/hs-paired-leaves/measure/scripts/census.mjs`). It counts:
- the relations between two non-literal reads: `===`, `!==`, `==`, `!=`; the lookups `s.indexOf(x)`, `includes`,
  `startsWith`, `endsWith`, `lastIndexOf`, `get`, `has`; and the primordial forms `StringPrototypeIndexOf(s, x)` and
  the like;
- the loops over a list whose local is bound by `c ? xs : []` or `xs ?? []`.

The 44 AACR instances were not read.

| shape | units | examples |
|---|---|---|
| a text lookup between two reads of one input, behind a truth test of the argument | 1 | node#66159 `formatError` L2006 `(message && StringPrototypeIndexOf(stack, message))`, L1962/1970 `StringPrototypeIncludes(stack, message / name)` (`stack`, `message`, `name` all read from `err`) |
| primordial lookups (`StringPrototype*`, `ArrayPrototype*`, `ObjectPrototype*`) that meetTable did not read | 2 | node#66159 `formatError` (28 sites), node#66154 `readableStreamPipeTo` (2) |
| an input member compared with a world answer or another parameter | 4 | cline#14501 `session.repoContext.repoUrl === input.repoUrl`, cline#15041 `getClineAccountId() !== scope.accountId`, svelte#17674 `context.path.at(-1) === declarator.id` |
| a lookup of an input key in a collection | 6 | cline#14078 `ctx.liveSessions.get(sessionId)`, svelte#17674 `context.state.scope.get(name)` |
| a gated loop over a list (`c ? xs : []`, then `while (xs.length)` or `for … of`) | 3 | n8n#41943 `items = nodeSuccessData[outputIndex]?.length ? … : []` then `while (items.length)`; n8n#42349 `refs = Array.isArray(rawRefs) ? rawRefs : []`; typescript-go#3436 `requiredProps = … ?? []` |

The meets already cover the compares and collection lookups: a run's pair that did not meet takes the other side's value
(meetPairOf, meetValues). What they do not cover:
- **A relation that the draws never run.** node#66159 holds `message` falsy on all 30 draws, so the lookup never runs.
- **A relation one leaf cannot meet.** The receiver must hold the argument at 0, and the unit's own text must sit inside
  the argument.
- **The primordial form**, which meetTable never read.

The empty list of records is the second shape. changesOf's `push`/`elementOf` builds no record whose required field is
a dictionary, so the empty list stays empty.

## Mechanism 1: the paired move (`hs-paired-leaves`, `hs-paired-leaves-primordials`)

- **exec/compared.mjs `lookupOf`** reads a call as a lookup. It reads the method form `r.indexOf(a, from)` and the
  primordial form `StringPrototypeIndexOf(r, a, from)` (the String, Array, TypedArray, Map, Set, WeakMap and WeakSet
  families, Safe-prefixed too), the latter as the method form. Its result carries the receiver, the argument, the rest,
  the name and the family. meetTable now takes its lookup sites from it, and meetMarks probes a primordial's first two
  arguments, so the w9di text meet and the collection meets apply to the primordial form as well.
- **search.mjs `readRelations`** (in unitBranches `literals.near.pairs`) reads the relations in the target conditions:
  - a text lookup (the method form or a String primordial), neither side a literal;
  - an equality, neither side a literal.

  Each read is followed to the keys it is read under (`readKeysOf`): a member's name, a call's `m()`, a local's
  declarations and assignments in the unit, and a function of the unit's own file to what its returns read, three hops
  deep. node#66159 reads `stack` through `getStackString(ctx, err)` and `message` from `err.message`. Each relation
  carries the texts the unit looks up in a text (the literal arguments of its text lookups, those on the relation's own
  receiver first: node#66159 `'\n    at'`), PAIRED_TEXTS at most.
- **changesOf `pairs` (`pairedChanges`)** works on two leaves of the same parameter, the nearest holders first, at most
  PAIRED_LEAVES pairs: a leaf under a receiver key (`a`) and a leaf under an argument key (`b`), each held or a declared
  field the input lacks. **One** change sets both: `b := t` and `a := t`, then `a := t + t`, for each text `t`
  (PAIRED_OWN_TEXT `'lean'` when the unit looks up none). An equality also sets `a := b`'s held primitive. Each change is
  made only where both declared types admit the values, at most PAIRED_PER_INPUT per input, in PAIRED_TIER (one ahead
  of the meets, as w9dk's paired proposals sit).
- **The recipe carries the pair.** A change's `also` sets the other leaf (`applyRecipe`), `extend` replaces the changes
  on both leaves, and `recipeText` writes `arg0.text set "##" & arg0.heading set "#"`.

Why `t` and then `t + t`: a receiver equal to the argument puts the argument at 0, which meets `indexOf`, `startsWith`,
`includes` and equality alike. The doubled text keeps a lookup past the argument's end finding the text again. Without
it, the slice of a one-character text masks the change (`'#'.slice(0, -1)` and `'#'.slice(0, 0)` are both `''`).

Pair `search_paired_text`, three states:
- PASS-bounded on 91923aeb13;
- WITNESS with the rule, from `arg0.text set "##" & arg0.heading set "#"`;
- PASS-bounded under each of the two breaks.

The same pair in the method form (`e.text.indexOf(e.heading)`) is a WITNESS on the base already: the w9di text meet
gets there over 270 tries. That is why the pair uses the primordial form.

## Mechanism 2: the record element draw (`hs-paired-leaves-elements`)

- **exec/gen.mjs `elementDraw(spec, defs, seed, special)`** draws one value of a declared type by the generator, with
  no environment. Every required field is given; an optional field is present in the draw's share.
  - The value must be plain data: a function, a handle or an instance is left out where its field is optional, and the
    draw is refused where the field is required.
  - An empty list in it gets one drawn element, and an empty dictionary one key `k0`.
  - `special` is the generator's special-number draw (NaN, the infinities, -0).
  - At most DRAW_TRIES seeds; null when none fits.
- **changesOf** uses it in three places, each in the meets' tier and seeded by the leaf's place (deterministic):
  - `drawnList`: a list held empty, or absent, whose element type gives no leaf value (valuesOf none) takes one drawn
    element, once plain and once special;
  - `drawnRecord`: a leaf held null or absent whose declared type admits a record takes a drawn record;
  - an empty dictionary whose value type gives no leaf value takes one key (a literal of a target condition, else
    `k0`) holding a drawn value.

There is no red pair for this mechanism. Three attempts were green on the base:
- a list of records three declared types deep;
- the 41943 shape (`outputs[0]?.length ? … : []`, then `while`);
- the same behind four boundary tests.

In each, the draws hold elements, and the base's search then needs only a leaf value. On n8n#41943 the empty list is
the draws' correlation with an earlier throw: the draws that hold items throw at `get-additional-keys.ts:14`, and the
draws that pass hold `nodeSuccessData` empty. No pair reproduced that without an id-shaped construction.

## Measured (the edit-only pair, cause.py's A run by hand)

- **n8n#41943~h2:** the stop moves from 3076 (`while (items.length)` never true) to the 3100 conjunction. 3076 T, 3078 F,
  3092 T and 3100 `executionData.source === null` F are now reached. The planted line 3104 is not reached.
- **node#66159~h2:** the paired change is tried first on draw 6, and the two sides part at line 2006. Both then throw
  the same RangeError at `StringPrototypeRepeat(' ', ctx.indentationLvl)` (indentationLvl -1), which masks the change.
  The WITNESS the A run reports with the rule comes from recipes that leave `message` null, where `||` and `??` agree:
  it is a trace difference of the parent side's lazy `require('internal/url')`, two module instances of inspect.js
  under the A-run layout. It is no gain of this rule.

The details are in /root/lanes/hs-paired-leaves/final.md.
