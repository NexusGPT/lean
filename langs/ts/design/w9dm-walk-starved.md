# w9dm: no boundary is starved by the walk's cap

The lead's hand fix, 2026-11-05, on w9cl5's head (lane w9cl5-callee-uses: the uses of an untyped parameter read through same-file callees).

## The gap

`exec/gen.mjs` walks a shaped spec's boundaries as a mixed-radix number: the first boundary's digit turns fastest, each
later boundary's radix is the product of the earlier sizes (`exec/spec.mjs`, `b.radix`), and the walk is capped at WALK
(30) inputs. A boundary whose radix is past the walk's length never turns: on every walk input it holds its first value
(`q % b.cmp.length` with `q` 0). When the walk fills every input a run asks for (n 30), a late parameter's comparison is
never met at all. Measured by lane w9cl5 on nodejs__node#66159~m3 (`formatError`, lib/internal/util/inspect.js): once
`err` carried boundaries on `stack`, `message` and `name`, the digit of `keys` moved to radix 1296 to 2592 and `keys` was
`""` or `"x"` on all 30 inputs, so the planted edit (a negated `if` on `keys` holding `'stack'`, `'message'` or `'name'`)
stayed PASS-bounded while 28 of 30 inputs reached it (6 before w9cl5). The class: any unit whose boundary sizes multiply
past the cap starves the parameters past the product; the gain of one parameter's boundaries is another's starvation.

## The rule

`choose(b)` (gen.mjs): a starved compared boundary (`b.radix >= walkLen`, rank 0) takes `(walk + floor(walk /
|cmp|)) % |cmp|`: it cycles its values across the walk, skewed by one each period so that over the walk it meets
different values of the fast digits, instead of holding its first value. A starved truthiness-only boundary (rank 1)
keeps its rule (the declared draw, `-1`). Nothing changes for a boundary the walk enumerates (`radix < walkLen`).
LEAN_BREAK=w9dm-walk-starved: as before.

## Checks

- pair `walk_starved` (score and age at two literals each, tag compared to "vip" at radix 49; the candidate differs on
  "vip" alone): PASS-bounded on w9cl5's head, WITNESS with the rule, PASS-bounded under the break.
- node#66159~m3 through `hour.py --set slice --only` on this tree, before (w9cl5's head) and after.
