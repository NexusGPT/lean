# Plain data past the bound keeps its leaves (lane d-hard-cause, 2026-11-15)

## What was missing
Past the type-reading bound (exec/spec.mjs `depth > 5`) cutSpec reads a leaf as it is (lane w9av) and every object
type as lean's opaque stand-in. A plain record there (an element of a list five records down: `{ id: string; kind:
'workflow' | 'agent' }`) lost the very values its guards compare: the draws gave a handle, and the search's drawn
element of an empty list (gen.mjs elementDraw, which keeps plain data only) gave `{}`, whose `kind` is undefined on
every input. `usedBy.filter(({ kind }) => kind === 'workflow')` was empty on every input lean built.

## Count
n8n#42117~h2 (with union-not-a-level on, the element sits one level past the bound): 0 of 2 changed statements reached
without this rule, 2 of 2 with it. The 447 pull requests: as union-not-a-level (141 files open with
`proof/unreached-change` as their last reason; by hand on n8n#42276, see union-not-a-level.md).

## The rule
spec.mjs `cutRecord`, read first by cutSpec: an object type past the bound with no call or construct signature, no
method member, no index signature and 1 to 24 members (or such a type with null or undefined) is read as a record whose
members are leaves read as cutSpec reads a leaf (a primitive, a literal, an enum, a union of those with the absent
values) and every other member cut (lean's stand-in, cutSpec mode `cut`: never read further). A list of such records or
leaves is a list of them. Each member spends one node of the reading's budget. Any other type is read as before.
`LEAN_BREAK=cut-record-leaves`: every object type past the bound is the opaque stand-in, as before.

## Limits
One level only: a record inside the read record stays the stand-in. A type with a method stays a service's handle
(its members answer through the world). Not measured: the bench cost (lead's batch pass).

## Test
`tests/cut-record-leaves.mjs`: a list's element five records down is a record holding its literal discriminant and an
optional primitive; the drawn element holds the leaves; a record with a method stays the stand-in. `--break`: red.
