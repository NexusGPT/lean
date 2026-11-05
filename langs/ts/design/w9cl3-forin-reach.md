# w9cl3: one reading of a for-in over an untyped parameter

Lane w9cl (design/w9cl-untyped-js-parameter.md) proposes a dictionary for a JavaScript parameter that a `for (const k in p)`
iterates. Its keys are the strings the loop tests `k` with, and each key holds the value its test's branch reads. Lane w9bf
(design/w9bf-reach-limits.md) gives the object a for-in reads the keys in reach of its key, as a record whose `forIn` keys
the search keeps alone. On the shared heads since ecc30c5919, which carry both lanes, the pair `untyped_js_for_in` row
`lane B totals WITNESS` is PASS-bounded. Only `LEAN_BREAK=reach-for-in` brings it back.

## The mechanism (from the code and one traced run)

The masking does not happen in any of the four places the brief named first. It happens one step earlier, in what usage.mjs
binds.

1. **usage.mjs 186** (`bind(env, decl.name, keysOf(n))`, lane w9bf) binds the loop variable `k` to the collection's `keys`
   node. **usage.mjs 123** (`obj[k]` with k a key of obj -> `valueOf(n)`) does the same for `p[k]`, so an alias
   `const cell = p[k]` is bound to the collection's `value` node. proposed.mjs `forInDict` asks usage.mjs for `k` and
   each alias as extra roots (`usage(..., { roots: [keyId, ...aliases] })`). The walk binds the roots first and then binds
   both names again, so every read of `k` and of `cell` lands on the collection's nodes and the extra roots stay empty.
   `keysOf` reads the key's compares and conversions off `use.locals[0].node` (proposed.mjs, the `keyNode` line before
   this lane), so it sees no conversion. The inner loop of `totals`, `for (const amount in cell) n += Number(amount) || 0`,
   tests its key with nothing but the conversion. Its proposed dictionary is therefore keyed `k0` alone, and
   `parseFloat('k0')` and `Number('k0')` are both NaN.
2. With the proposal's inner dictionary empty of telling keys, the only draw that holds the conversion texts is w9bf's
   record (spec.mjs shapeOpaque, the second option of the `lateDict` union). Its fields are optional. While walking, a
   refined record's fields are all present (gen.mjs `record`: `spec.refined && walking`), and otherwise each is present
   7 times in 10, so the `#list` column holds most of the 15 conversion texts at once. `'1e+21'` is among them, and the
   sum is 1e21 on both sides: `12` (`'12px'` to parseFloat) and `26` (`'0x1A'` to Number) are lost below its ulp. w9bf's
   `only` change, which would keep `'12px'` alone, never runs. The search stops at once with "every target branch reached
   by the draws" (tried 0).

Traced run (a `console.error` in forInDict, added locally and not committed;
`/root/da-bench/w9cl3/work/trace.out`):

```
== LEAN_BREAK=
[w9cl3] depth 0 loop key key keyNode.converts [] compares [] alias nodes [{"name":"cell","string":false,"typeofs":[],"keys":false}]
[w9cl3] depth 1 loop key amount keyNode.converts [] compares [] alias nodes []
[w9cl3] depth 1 dict keys ["k0"] byKey []
PASS-bounded: the records agree on the 11 input(s) that complete line 25 ...
== LEAN_BREAK=reach-for-in
[w9cl3] depth 0 loop key key keyNode.converts [] compares ["meta"] alias nodes [{"name":"cell","string":true,"typeofs":["object"],"keys":false}]
[w9cl3] depth 1 loop key amount keyNode.converts ["fallback","parse"] compares [] alias nodes []
[w9cl3] depth 1 dict keys [""," ","1.5","12px","0x1A","1e3","Infinity","0b11",".5","-0","1_000","k0"] byKey []
WITNESS
```

The PASS-bounded run's input 16 is
`{"IN:Xb": "SL:y", "v5:Lb#list": {"", " ", "-1.5", "0b11", "0x1A", "12px", "1e+21"}}`. Both sides return `v5: 1e21`.

The hypotheses the brief named, each with the line that decides it:

- *spec.mjs 618 (w9bf's refinement of a dict's value) overrides the branch value*: no. The proposal's dictionary joins
  the spec at spec.mjs 469 (`lateDict`), after `shapeByUsage`, so `refineSpec` never sees it. Its `byKey` reaches gen.mjs
  intact: the outer `9T_:Brc#list` key holds the inner dictionary in every drawn input.
- *the `only` changes (search.mjs 597, 633) delete the proposed keys*: no. They are built only for a record with `forIn`,
  and the search tried 0 changes.
- *the union `prefer: 0` (spec.mjs 469) is lost*: no. The dictionary is option 0 and is drawn first while walking. The
  dictionary itself is what is wrong (point 1).
- *gen.mjs 244, one to three keys, never includes the tested key beside w9bf's keys*: no. The proposal's key list is
  `["meta","9T_:Brc","9T_:Brc#list","k0"]`. The outer key is drawn, but its inner dictionary has no telling key (point 1).

## The one reading

The keys the loop tests ARE the keys the reach rule holds and keeps alone, and each key's value is the one its branch
reads:

- **exec/forin.mjs `keysOfKeyNode`**: the reach rule's keys of one key node (compares, includes, pattern samples with
  the captured parts' literals, conversion texts). `forInKeys` (the reach rule) and proposed.mjs `keysOf` (the proposal)
  both call it, so both readings key the loop with one list, the same samples included.
- **exec/proposed.mjs `forInDict`**: reads the key and each alias where the walk binds them. That is the collection's
  `keys` and `value` nodes (`collAt`: the parameter's node at depth 0, the enclosing collection's `value` node for a loop
  over an alias), merged with the extra roots, which hold the reads when w9bf's binding is off. `keysOf` keys the
  dictionary with the named keys (equality, `includes`, `startsWith`/`endsWith` on the key, each with the branch its test
  governs), then with `keysOfKeyNode`'s keys. Each of those takes the branch of the first pattern test it passes, or of an
  affix test inside that branch it carries. A pattern that none of those keys passes is sampled as before.
- **exec/spec.mjs `foldForIn`**: at the `lateDict` join, the reach rule's record of the same parameter (a union option
  with `forIn`) leaves the usage-shaped union. Its keys join the dictionary's (a key the other version's reads add), and
  the dictionary carries `forIn`. A loop over a parameter is drawn one way: one to three of its keys, each with its
  branch's value. The record no longer draws every key at once.
- **exec/search.mjs `changesOf`**: a dictionary with `forIn` gets the record's changes. Each held key is kept alone
  (`only`, tier 0 where the key holds a literal of the condition the changed line sits under), and each absent key is
  added last (tier 4) with its branch's value. A held key's value is walked by its branch's value.

Nothing here names a pair, a key text or a conversion. The rule is: one key node, one key list, one draw per for-in over
a parameter.

`LEAN_BREAK=w9cl3-forin-reach` restores the masking. The proposal reads its extra roots alone and samples its own
patterns, the record stays beside the dictionary, and the dictionary's keys are never kept alone. `untyped_js_for_in`
`totals` is WITNESS without the break and PASS-bounded under it, on 6 of 6 seeds (1 to 6) in both directions.

## Scope

- Only a JavaScript parameter with no declared type, iterated by a `for-in` statement, has a proposed dictionary (proposed.mjs).
  Every other for-in, Object.keys and Object.entries reading is w9bf's alone, unchanged (forInKeys keeps its break and
  its output).
- usage.mjs is unchanged. The proposal now reads the nodes usage.mjs binds, instead of asking for a binding that the walk
  overrides.
