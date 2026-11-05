# w9dh-pass-bounded: result

Lane `w9dh-pass-bounded`, branch `lane/w9dh-pass-bounded` on the shared head cc324c1c28 (unchanged during the lane: no
merge needed). Commits: 09ed9704d3 (world boundaries), 2e21a8fbd0 (absent host hook). Work dir `/root/da-bench/w9dh/work`.

## 1. Census: the 17 `no-witness/pass-bounded` hard mutants of hard-all-f2ddb887d4-daa34681e63c-1

The old run's lean rows carry no reach or behaviour record, so every id was run again on the shared head cc324c1c28
(`/root/runs/merge-w9aj`) with `scripts/one.py` (check.mjs as `hard_check.check_one` runs it: n 30, dafny 30 s, nice 15,
one at a time, temp dir under the work dir; the full verdict kept). Each was classified from lane B's `bound.behaviour`
(statement status, gaps), `bound.search` and `bound.world`. Checkouts are blobless at each instance's `commit`
(`scripts/checkout.sh`). Rows: `before/rows.jsonl`; extraction: `scripts/census.py before`; table also in `census.md`.

| class | n | ids | what the record says |
|---|---|---|---|
| F already WITNESS on cc324c1c28 | 3 | cline#14501~h1, three.js#34309~h3, n8n#42125~h2 | the morning's landings (observed inputs, world search) reach the edit and separate the sides |
| R1 not reached: a host global the sandbox leaves absent guards the unit | 3 | react#37076~h1, react#37076~h3, react#37778~h3 | `hook == null` never takes F (`window.__REACT_DEVTOOLS_GLOBAL_HOOK__` is on bridge.mjs `BRIDGE_DENY`); 37778: `typeof __REACT_DEVTOOLS_GLOBAL_HOOK__ === 'undefined'` never F, `__DEV__` never T |
| R2 not reached: a chain of guards on world or receiver answers, the 30-input bound hit | 4 | cline#14501~h2, three.js#34734~h3, three.js#35082~h3, n8n#41943~h2 | 14501~h2: a listed session must match the input's title, repo and model (a world value that must agree with the input), then a clock comparison; 34734: `array.constructor === Uint16Array` (a world value of a built-in class); 35082: `isRenderTargetTexture` F, `textureGPU !== undefined`, then `isCompressedTexture` T; 41943~h2: nested `executionData.source` / `pairedItem` |
| R3 not reached: an inner function only a stream callback calls | 1 | node#66154~h2 | `shutdownWithAnAction` is never driven; the search stopped at its time bound |
| A1 reached, sides agree: no draw or answer holds the value where the changed operator's two forms part | 4 | three.js#35113~h2, cline#15041~h3, node#66159~h2, n8n#41943~h1 | 35113: `object.count > 1` vs `>= 1`, where count is a world answer (receiver field) and the menu has no 1; the world search stopped at "no input infects" after 0 tries. 15041: `Date.now() - checkedAt < TTL` (`<=`), the clock difference never equals the TTL. 66159: `(message && indexOf(stack, message)) \|\| -1` vs `??`, which parts only when the stack starts with the message and the message holds a `\n    at` frame line (a relation between two world values; equivalent on every other input). 41943~h1: a `<` vs `<=` loop bound whose extra iteration reads an empty list |
| A2 reached, sides agree: the effect is a no-op on the input that runs it | 1 | n8n#42125~h3 | `.finally(() => capacityReservation.release())` ran on 1 input, where nothing was reserved |
| A3 reached, sides agree: equivalent on every input | 1 | svelte#17885~h2 | two independent assignments swapped (`component_context.function`, `dev_current_component_function`), 32 inputs |

The largest open classes were A1 and R2 (4 each). A1's members have four different forms. R2's members have four
different guard chains. I built the rule for A1's world-answer form first, then for R1 (3 ids, one structure).

## 2. Mechanisms (both general rules about what the world search may set; neither names an id)

### w9dh-world-boundaries: the boundary of a changed ordered comparison, set as the world's answer (commit 09ed9704d3)

- Files: `langs/ts/exec/compared.mjs` (comparedTable `cmp` rows, numberKinds/numberConstants, changedConversions reads `cmp`, guideOf skips them), `langs/ts/exec/search.mjs` (searchPlan merges them; worldInfect's gate moved to the plan, where each break empties its own rows), `tests/break.mjs`, pair `tests/pairs/boundary_world`, `design/w9dh-pass-bounded.md`.
- Rule: a read that an ordered comparison (`<`, `<=`, `>`, `>=`) on a changed line holds against a number gets that number as an infecting world answer. The number can be a literal, a negated literal, a file const folded from literals (`60 * 1000`), or such a fold in place. The world search's infection step (w9aj's step) sets it on the draws in turn. The number is the one value where the two forms part. This rule is never a guide.
- Red first: pair `boundary_world` (`scene.count > 2` vs `>= 2` on a faked package) is PASS-bounded on cc324c1c28 and WITNESS with the rule. `LEAN_BREAK=w9dh-world-boundaries` takes it back to PASS-bounded (tests/lib-break.mjs: 1 row, 0 failed).

### w9dh-absent-global: a host hook held absent on every draw, read as an answer of the world (commit 2e21a8fbd0)

- Files: `langs/ts/exec/bridge.mjs` (worldAbsent/absentAnswer in bridgeGlobal), `tests/break.mjs`, pair `tests/pairs/absent_hook_world`, design note (second part).
- Rule: a read through the global object of a name the draws hold absent on every input (`BRIDGE_DENY`: the hooks a browser extension sets) is the world's answer at `global:<name>`. It stays absent on every draw, as before. A world recipe may set it present (the bridge fake) or null, the same on both sides. The climb past the exit (w9bd) then runs a unit that rests on the hook past its guard.
- Red first: pair `absent_hook_world` is PASS-bounded on cc324c1c28 and WITNESS with the rule. `LEAN_BREAK=w9dh-absent-global` takes it back to PASS-bounded (1 row, 0 failed).

### Tried and dropped (no measured impact)

I tried ordering the world search's infection step so that draws that ran the changed code come first. It moved
nothing on `search_boundary`, so I reverted it before committing. Finding: `tests/search-inputs.mjs` is red on cc324c1c28
itself (the `search_boundary` pair is PASS-bounded where it expects WITNESS). That pair is A1's input-leaf form. The
draws reach every branch target, so the input search stops at "every target branch reached" after 11 tries. Its
boundary 2^53 is a tier-2 change, while the infection step tries tier-0 changes only. The same assertion fails on the
head and on this branch, so it is open and not a regression of this lane.

## 3. Measurements (`scripts/one.py`, before = cc324c1c28, after = this branch; seconds include load 35-90)

The fixed ids:

| id | class | before | after | witness site | seconds before -> after |
|---|---|---|---|---|---|
| three.js#35113~h2 | A1 | PASS-bounded | WITNESS (world: `this.object.count = lit:1`) | outcome: RenderObject.js:915 `return hashString( cacheKey )` (the cache key differs) | 48.0 -> 23.7 |
| react#37076~h1 | R1 | PASS-bounded | WITNESS (world: `global:__REACT_DEVTOOLS_GLOBAL_HOOK__ = fake`) | trace: `new global:WebSocket("ws://localhost:8097")` vs `("ws://localhostx:8097")` | 6.4 -> 13.8 |

The rest of their classes:

| id | class | before | after | why it stays |
|---|---|---|---|---|
| cline#15041~h3 | A1 | PASS-bounded | PASS-bounded | the clock form (`Date.now() - t < TTL`), not covered |
| node#66159~h2 | A1 | PASS-bounded | PASS-bounded | a relation between two world values, not covered |
| n8n#41943~h1 | A1 | PASS-bounded | PASS-bounded | a list too short for the extra iteration, not covered |
| react#37076~h3 | R1 | PASS-bounded | PASS-bounded | the hook is set now, but the next guard (`!isAppActive()`) stops it |
| react#37778~h3 | R1 | PASS-bounded | PASS-bounded | a bare free identifier (`typeof X`, `__DEV__`) has no trap on the context's global object |

All 17 ids were run with the first mechanism (`after/rows.jsonl`): 35113~h2 flips and the other 16 keep their
verdicts, so there are no regressions on the set. The three R1 ids were run again with both mechanisms
(`after2/rows.jsonl`). Net on the 17: 3 were already WITNESS on the head, and 2 more are WITNESS on this branch.

Regression checks, all green on this branch: pairs boundary_world, absent_hook_world, conversion_world (and its break
row), world_guard_path, early_exit_world, bridge_fake_thenable, lib_globals, w9j_free_global, w9j_free_global_call,
world_free_global, world_host_trap; tests w9aj-numeric-conversion (23), w9ac-compare-literals (22), w9bm-world-decided
(26), w9ab-world-calls (3), w9cs-world-model (11), exec/bridge.test.mjs. `tests/search-inputs.mjs` is red on both the
head and the branch (above).

Quick set: not completed (section 4).

The new wide run hard-all-cc324c1c28-dac7578e2a57-1 had no ledger when this lane ended (hour.py still running, 3 h 47
min in at 08:40). Its recount of the 17 is still to do.

## 4. Quick set: not completed

`quick-w9dh-pass-bounded-2e21a8fbd0-1` started at 10:22, when the one-minute load held under 30 (the lead's script
with `--jobs 2`: `/root/da-bench/w9dh/work/scripts/quick-branch-j2.sh`). It was killed at 11:06 by the 2-hour limit
on its waiter, with 15 instances left. No hour.md, so there is no MOVE number. The partial log is
`/root/da-bench/lead-quick/quick-w9dh-pass-bounded-2e21a8fbd0-1.out`.
