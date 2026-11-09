# hs-reach-state: a changed default infects, and the world search takes seeded faults back before it climbs

Lane hs-reach-state (from w9g25 850bdea30a). Files: `exec/search.mjs` (valueSites, searchWorld), `tests/break.mjs`,
pairs `search_param_default`, `search_fault_starts`. Pair path only: the writer (new-unit.mjs, new-test.mjs) calls neither.

## What was wrong

Eleven hard ids are PASS-bounded because the planted statement never runs (or runs with its difference masked). Read on
850bdea30a by hand (pairhand.sh, the A pair at the PR head against the mutant, n 30, seed 1), their stops are of several
shapes; two of them are general gaps of the world search (search.mjs searchWorld), and gemini#27570~h2 needs both.

1. **A changed parameter default is no value of the change.** `valueSites` reads the values a changed line computes: a
   call's arguments, a variable's initializer, an assignment's right, a return, a condition. A parameter's initializer
   was not among them. When the change is a default (`wrapsAround: boolean = false` to `= true`), no draw is infected,
   whatever it leaves out, and no draw "ran the change" either (`executedOf` with no value site falls back to a completed
   changed statement, and a signature completes none). So the world search had no infected start, no exit to climb past
   (`search-past-exit` needs a draw that did not run the change, read the same way), and the input search had no target
   (the changed line holds no branch): `no target branch`, `no input infects`. gemini#27570~h2: the default is read only
   on the dynamic path (`config.getExperimentalDynamicModelConfiguration?.() === true`), behind answers of the world.

2. **A start that stopped at a seeded fault waits for its climb.** A seeded fault (fake.mjs `faultDraw`: one call in
   twelve, by the draw's seed and the call's path) is lean's own draw, not something the program does. The climb of a
   start that threw at one takes it back first (worldMoves: a throw's latest answer first). But the climbs run one
   start at a time, `perStart` (12) tries each, in the queue's order; the starts before it climb answers that stopped
   nothing and spend the search's tries (`maxInputs`, 30 at n 30). On gemini#27570~h2, with (1) in place, the 30 tries
   went to the first five climbs; with 300 tries the witness was the 23rd climb's first move (try 166): draw 24, its
   fault at `arg0.getModel()#1` taken back.

## The rules

1. **A parameter's initializer is a value site** (`valueSites`, `ts.isParameter(n) && n.initializer`). The value marks
   wrap it (`x = state.v(file, k, <default>)`): it is computed exactly when the call leaves the parameter out, so a
   changed default infects every such draw, and `own` (the value evaluates the changed token itself) makes such a draw
   one that ran the change. The world search then climbs the infected draws as it climbs any masked change (guided
   moves answer a compared read with its literal, the answers after the infected value first).
   LEAN_BREAK=hs-reach-state-param-default: no such value site, as before.

2. **The fault starts** (searchWorld, before the climbs, after the catch starts). Every start whose run threw at a
   seeded fault (its last answer `fault:<path>`, kind `fault`), the infected starts in the queue's order and then the
   exits in theirs, is run once with that fault taken back (`[path, 'ok']`, the world search's own move). A difference
   is the search's; a run that went further is the start its climb begins from (its world, answers, ran, threw), so a
   next fault it meets is its climb's first move; an exit that the take-back ran into the change is queued as an
   infected start too. One try a start; the tries count in the search's budget (`faultStarts` in the summary).
   LEAN_BREAK=hs-reach-state-fault-starts: none, as before.

   A first version took a start's faults back one after another (at most UNBLOCK_PER_RUN a start): on n8n#42117~h2 it
   spent 26 of the 30 tries before any climb, and gemini#27570~h2's witness came at try 27 instead of 17. One try a
   start is the breadth step; what follows a second fault is the climb's.

Why before the climbs and not inside them: the take-back is the one move no other move stands in for (the fault ends
the run whatever the other answers are), it costs one try, and a start's further moves are only worth trying once the
run goes past the fault. Breadth over the starts for this one move, depth for the rest.

## Pairs (tests/run.mjs --pair)

| pair | base 850bdea30a | with the rules | its own break | the other rule's break |
|---|---|---|---|---|
| `search_param_default` | FAIL (PASS-bounded) | PASS (WITNESS) | FAIL (PASS-bounded) | PASS |
| `search_fault_starts` | FAIL (PASS-bounded) | PASS (WITNESS, 7 tries) | FAIL (PASS-bounded, 30 tries, 8 climbs) | PASS |

`search_param_default`: `slice(settings, at, wrap = false)` shows `wrap` only when `settings.mode()` (declared `any`)
answers `'dynamic'`; no draw gives it and the input search has no target. With rule 1 the draws that leave `wrap` out
are infected and the guided move answers `mode()` with `'dynamic'`.

`search_fault_starts`: `pump` puts `name.length + 1` against `+ 2` on the draws whose name is `'go'` and whose x is not
finite (7 and 11 of seed 1); the method's name `claimPort` is chosen so that its seeded fault falls on both (nothing
else depends on it). The other draws walk a feed of twelve answers no move takes further: their climbs spend the 30
tries before draw 7's.

## Measured (by hand, pairhand.sh, A pair, n 30, seed 1)

gemini#27570~h2: PASS-bounded (hunk 43 unreached, "no target branch") on 850bdea30a; WITNESS with both rules (hunk 43
witness, site line 169 `outcome`, from draw 24 with `fault:arg0.getModel()#1 = ok`); with rule 1 alone PASS-bounded
(hunk 43 "reached, no difference within the bound", 64 of 83 inputs); with rule 2 alone PASS-bounded (hunk 43
unreached). The other ten ids and the no-regression measure: the lane's final.md.

## Tried and dropped

- Typing a project module a reached file imports by a non-relative specifier, for when that file cannot load (spec.mjs;
  Checkmate#3398~h3's `@/Utils/ApiClient` answered the untyped menu's null): the exit moved from UseApi.ts:17 to the
  unit's own line 299 but the answer is `Promise<opaque>` (axios is absent) and the render dies at a dozen other
  absent-package answers; no verdict moved. Patch kept at the lane's `measure/alias-typing-dropped.patch`.
- A union's members at the union's depth (spec.mjs): reads n8n#41943~h2's `pairedItem` as a record, but every optional
  field is one level shallower, the draws of every unit change, and 41943's search reached 2 targets against 12.
- Symbol-keyed reads on handles as world reads (lane hs-host's dropped patch): svelte#17728~h1 completes line 220 on 3
  inputs with records agreeing, as hs-host found; no verdict moved.
- No seeded fault on a call into a project module lean could not load: gemini's faulting calls are into modules faked
  another way and into its typed parameter, so the rule did not apply.
