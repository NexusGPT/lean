# The meets of an order compare and of a record a guard tests for truth (lane hs-meet-kinds)

## The gap

The meet probes (design/w9bm-world-decided.md, design/hs-meet-callees.md) record the pairs of `===`/`!==`/`==`/`!=` and
of the one-argument lookups. Two shapes a gate uses got no move:

- **an order compare** (`<`, `<=`, `>`, `>=`). The draws and the search's literal moves (leafValues: the unit's literals,
  the type's boundaries, a neighbour by one) hold numbers far from the compare's boundary when one side is computed
  (`Date.now() - scope.configuredCache.checkedAt < CONFIGURED_TTL_MS`: the clock's epoch minus a drawn number). A planted
  `<` → `<=` differs only on the boundary, so every input agrees.
- **a falsy leaf whose declared type admits a record** (`configuredCache: { checkedAt: number; configured: boolean } |
  null`), tested for truth by a target condition. leafValues gives primitives only, and lane hs-truth-keys' truth move
  gives `true` only to a leaf whose type has no truthy value of its own. A draw that passed the guards before the gate with
  `null` there never takes the branch, whatever the search changes.

On cline#15041~h3 one input of 30 passes the account gates of `isConnectorsAvailable` (the world's account id met with
the scope's), and it holds `configuredCache: null`: the TTL test never runs.

## The rule

1. **Bound** (`LEAN_BREAK=hs-meet-bound`; `search.mjs meetTable 'bound'`, `meetMarks`, `boundaryPairsOf`, `meetValues`;
   `run.mjs siteState.ro/rl/rr`). Syntax only: every order compare in a meet span. Each side, or each operand of a side
   that is a sum or a difference (one level: `A - B`, `A + B`), is probed with its sign in `L - R` (`state.ro`); the sides
   are held by `state.rl`/`state.rr`, each evaluated once, in its order, its value back unchanged. With both sides finite
   numbers and `D = L - R ≠ 0`, an operand x of sign s moves D by s per unit, so the pair is `{ a: x, bs: [x - s·D,
   x - s·D - 1, x - s·D + 1], bound: true }`: the boundary and one either side, so `<` and `<=` (and a bound one off)
   part. The leaf holding x (an input leaf by its value, a world leaf of the same type) takes them in the meets' tier;
   a `bound` pair is met from the operand only (meetValues never moves the other side to x).
2. **Record truth** (`LEAN_BREAK=hs-meet-truth-record`; `changesOf` `truthMove`). A leaf at a key a target condition
   tests for truth (unitBranches `truths`), holding a falsy primitive or absent, whose declared type has a record
   option, takes that record, built as a grown list's element is (`elementOf`: its required fields' first values, an
   optional primitive), in the meets' tier.

Both are the same change on both sides: an input leaf set, never a side. Only values of the leaf's declared type
(`fits`), and only numbers the run itself computed, are used.

## The pair (`tests/pairs/search_bound_meets`)

`cachedStatus(session, scope, force?)` answers from its cache only when `session.accountId() === scope.accountId`, a
prior entry and the cache are present and `Date.now() - scope.cache.checkedAt < TTL_MS`; the candidate's `<=` differs
only on an entry exactly one TTL old.

| state | lane B |
| --- | --- |
| base 0b93b7e298 | PASS-bounded (the one input past the account gate holds no cache) |
| rule | WITNESS (source: search, `arg1.cache set {...}`, then `arg1.cache.checkedAt set 1699999947950`) |
| `LEAN_BREAK=hs-meet-bound` | PASS-bounded |
| `LEAN_BREAK=hs-meet-truth-record` | PASS-bounded |

## Measured

By hand (check.mjs through the bench's command on a checkout at the instance's commit plus the mutant, n 30):

| id | 0b93b7e298 | rule | each break alone |
| --- | --- | --- | --- |
| cline#15041~h3 | PASS-bounded (1 input completes line 364; `scope.configuredCache` never truthy past the gates) | **WITNESS** (source: search, from draw 27: `arg0.configuredCache set {...}`, `arg0.configuredCache.checkedAt set 1699999947958`; parent goes on to the probe and throws at a seeded fault, candidate returns the cached `true`) | PASS-bounded under each |

The census of the lane's other kinds, and why they are not built here, is in the lane's report
(/root/lanes/hs-meet-kinds/final.md).
