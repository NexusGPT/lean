# The meets of a changed function's callees (lane hs-meet-callees)

## The gap

The meet probes of lane w9bm (design/w9bm-world-decided.md: `search.mjs meetTable, meetMarks, meetValues`, `run.mjs
keepMeets`) are compiled into the spans of the top-level functions a changed line falls in, in the unit's own file.
A gate the changed code passes through often sits in a function it calls: a helper of another file
(`workflowsBlockedFromPublish`: `sourceIds.has(requirement.id)` over a list it loops on), a validator a constructor
calls (`isBrandCheck`'s `value[kType] === brand`), a method `this.` calls that compares an input's field with an
imported constant (`setTextureParameters`: `texture.colorSpace === NoColorSpace`). There the run records no pair, so
the search never learns the gate's other side, and every draw takes the same way through it.

Three more gaps sat behind those gates, found on the same runs:

- a field the draw made a handle (an untyped key of a declared record: `arg0.colorSpace`) compared with a primitive
  records a pair at the handle's path, which only a world answer could meet (worldMeetChanges); no input leaf took it;
- a gated loop over a list the input holds empty or lacks (`for (const r of requirements ?? [])`) never runs its gate,
  and the input search grows such a list only in its last tier (changesOf `push`, tier 4), or not at all when the key
  is absent or its element is a record;
- a lookup in an empty collection (`new Set(answered).has(x)` with nothing answered) records no pair, and an argument
  `o.k` the declared type does not name (a schema's inferred row) is absent, so no leaf holds it.

## The rule (`LEAN_BREAK=hs-meet-callees` breaks all of it)

1. **Callees** (`search.mjs moduleBindings, callTargets, calleeSpans`; `searchPlan` `callees`). Syntax only. Every
   call and `new` in a changed function's text whose callee is a unit of the file (`f(...)`, `this.m(...)` in a class
   method, `C.m(...)`, `new C(...)`'s constructor) or a binding another module exports (a named, default or namespace
   import, a CommonJS `require`, destructured or not), and a binding a top-level call of such a function made (`const
   isReadable = isBrandCheck('ReadableStream')`: the function it holds is written inside the factory). Imports resolve
   by the loader's own resolution (`run.mjs codeFileOf`: a relative path, else repo-map.mjs repositoryModule, inside
   the root, never a package). Breadth first, two hops (`CALLEE_HOPS`), at most 16 functions (`CALLEE_FUNCTIONS`).
   A callee of the unit's file joins its meet spans; one of another file is that file's meet probe (`calleeProbes`, one
   entry per pair, so the file compiles once per pair, `compileWithSites`); a callee's file is no file of the pair, so its
   module state cells and its other probes are as before. The value a probe records is the run's, so a gate's other side
   that is an imported binding is the value its module exports (`NoColorSpace` is `''`), no literal needed.
2. **Handle leaves** (`search.mjs handleMeets`, changesOf). An input leaf holding a handle whose path a pair names takes
   the pair's primitive, when the leaf's declared type admits it.
3. **Gated loops** (`meetTable` 'loop' and 'held', `run.mjs` `siteState.mo`, `siteState.mk`, `growsOf`, `inputPathsOf`;
   changesOf `grows`). A for-of in a meet span probes its collection (the left of `xs ?? []`); an empty list is found
   among the inputs by identity, and when a loop ran over nothing, each argument `o.k` a meet span handed whose `o` is an
   input object lacking `k` or holding it empty. Such a list gets one element in the meets' tier: the element's first
   value, or a record of its fields' (each required one, an optional primitive), plain data.
4. **Empty and absent lookups** (`meetPairOf` `empty`, `worldListChanges`, `run.mjs absentMeetChanges`). A lookup in an
   empty collection records its argument; an empty list the world answered takes it first. An absent value compared
   with values (a pair with no own side) sets each held `o.k` an input object lacks to them (at most three).
5. **Climb** (`searchInputs`, `run.mjs deeperOf`). A meet change whose run ran more statements than the entry it
   extends is climbed, as an unblock change that took the run further is; a meet that makes the unit return early runs
   fewer and is not.

Both sides get the same changes: a set input leaf, a world answer, never a side. Only values the run compared
against, or the element type's own first values, are used.

## The pair

`tests/pairs/search_meet_callees`: `upload` reads `primariesOf(image)` (spaces.ts) before its data, and the
candidate reads one element past the data. `primariesOf` throws unless the image's space is known or equals
`NO_SPACE`, which constants.ts builds (`["no", "space"].join("-")`) and no literal spells. On e1946bea9c: ASK (`no
input reached the body: every one of the 30 inputs threw at a guard`). With the rule: WITNESS (source: search).
Under `LEAN_BREAK=hs-meet-callees`: ASK.

## Measured

Lean alone (measure/one.py, check.mjs on the edit, n 30), e1946bea9c, then the rule:

| id | before | after | how far the rule took it |
| --- | --- | --- | --- |
| three.js#35082~h3 | PASS-bounded, 13 s | PASS-bounded, 13 s | `setTextureParameters` (a `this.` callee) is a meet site; draw 12 records `arg0.colorSpace` (a handle) against `''`, the leaf takes it, the run goes from 32 to 40 statements and is climbed. The next gate is `texture.isCompressedTexture`, a field only the subclass `CompressedTexture` declares; the input of declared type `Texture` holds nothing for it and the search has no move to a truthy value for it |
| n8n#42117~h2 | PASS-bounded, 61 s | PASS-bounded | `credential-missing-mode.ts` and `requirement-consumers.ts` are callee files. `requirements` (present, undefined) grows to `[{}]` (138 to 146 statements, climbed); `sourceIds.has(requirement.id)` records `undefined` against the bound ids; `requirements[0].id` takes each. Then `getWorkflowConsumerIds` reads `requirement.usedBy.filter`, a field the element's inferred type does not give: the run throws |
| node#66154~h2 | PASS-bounded, 90 s | PASS-bounded, 90 s | `writablestream.js` (22 sites) and `util.js` (4, `isBrandCheck`) are callee files; the brand check records `arg0` against `null` only, since `value[kState]` is a symbol-keyed read a handle answers undefined (lane hs-host). No CPU added on the draws |

The bench numbers are in the lane's report (/root/lanes/hs-meet-callees/final.md).
