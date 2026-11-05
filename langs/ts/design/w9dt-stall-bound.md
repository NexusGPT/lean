# w9dt: the input search's bound counts the tries since it last gained

Lane w9dt-edit-not-a-cause. Class: `witness/edit-not-a-cause` of the hard run hard-all-cc324c1c28-dac7578e2a57-1
(16 of 108). lean sees a difference in the unit, but the checker's cause stage says the planted edit's hunk does not cause it.

## What the cause stage asks of lean

cause.py reverts each hunk of the witnessed unit alone. Its A run for hunk h is lean on `--parent <head with h reverted>
--candidate <head>`: the two sides differ in h and nothing else. The pull request's other hunks are held constant.
A hunk is a cause only when that run is a WITNESS. For the edit's hunk, the A run is the same as
`one.py` (the PR head against the mutant).

So the class is decided by lean's search with the edit as the only change. Holding the other hunks constant, or
anchoring the comparison on the edit's hunk, is already what the A run does.

The benchmark's view (merge base against head plus edit, w9cw's `multi.py`) agrees with the A runs on every id but
one: no input there completes the edit's lines either. In that one (n8n#42117~h3), the "reached" row pairs the edit
with the base's old lines (80-85), so it does not mean the edit ran. So the main run has no reaching input for the
edit that the A run lacks.

## The census

Run with `one.py`, `--n 30`, seed 1, on the shared head cc4e509af0. Reach is read from the record's statement table
(`bound.behaviour.statements`, lane w9ct) and `bound.hunks`.

| sub-class | ids |
|---|---|
| closed on the shared head (lane w9dk's proposals) | Checkmate#3304~h3 |
| the edit's hunk alone is a witness; the cause stage marks it `needed` (it shares a hunk with the PR's declarations) | cline#14117~h2 |
| ASK (callback undriven: the drive budget is spent) | n8n#42438~h3 |
| reached, the records agree | Checkmate#3185~h3 (rendered unit: the difference needs `errors` emptied by a handler sequence) |
| default parameter, never absent on a reaching input; the world masks it (w9dk) | gemini-cli#27570~h2 |
| unreached: the search is cut by its input bound while it still climbs (this note) | n8n#42117~h3, three.js#34502~h2, cline#14359~h3 |
| unreached: a guard on a world answer or a seeded fault before the edit | Checkmate#3398~h3, react#37137~h3, n8n#41972~h2, n8n#42117~h2, svelte#18330~h3 |
| unreached: the search does not run (rendered unit) | gemini-cli#29612~h3 |
| unreached: a lookup in a module table keyed by an opaque field (and equivalent on every input, w9dk) | typescript-go#4493~h2 |
| unreached: a member under a program-made symbol key, which fake.mjs always answers `undefined` (the PR moved `event.__root` to `event[event_symbol]`) | svelte#17728~h1 |

The largest sub-class with one lever is the bounded one. The same 11 reach misses rerun at `--n 120` give:

- three.js#34502~h2: WITNESS.
- n8n#42117~h3: WITNESS.
- cline#14359~h3: reaches the edit; the records agree.
- The other 8: unchanged.

Of those three, n8n#42117~h3 is the search's own bound. At `--n 30` it had reached 10 of 14 targets and kept 5 inputs,
and was still gaining when the bound stopped it. The other two need more draws (three.js: the 64th draw), not more
search tries.

## The rule

`searchInputs` stopped after `maxInputs` tries counted from its start. A climb up a chain of guards keeps one input per
guard it passes (a meet change, lane w9bm, or a literal). Such a climb is cut at the count however steadily it gains.

The rule: the input bound counts the tries since the search last reached a target branch that no input had reached
(`gainedAt`, set where a fresh target is kept).

- A search that stalls stops exactly where it stopped before.
- One that still gains goes on.
- The CPU bound (`SEARCH_SHARE` of the unit's seconds) is unchanged.
- A far cap of `SEARCH_RENEWALS` × `maxInputs` tries ends any search (`design/constants.md`).

The rule reads only the search's own progress. It names no shape of code, no file and no repository.
`LEAN_BREAK=w9dt-stall-bound` restores the count since the start. Hook: `exec/search.mjs` searchInputs (`bounded`,
`gainedAt`).

## The pair

`tests/pairs/stall_bound`: `route(store, w)` holds two hunks.

1. A want with no id is `'missing'` instead of `'none'`. This is the PR's own change: the draws take it and it is witnessed at once.
2. Past 32 guards `e.<f> !== w.<f>` (e is `store.get(w.id)`, a world answer), the size is `e.size + 3` instead of `+ 2`. This is the planted change.

Every guard is apart on every draw, and the search meets the guards one kept input at a time (a world meet change).
`routeSize` is hunk 2 alone, which is the cause stage's A-run reading. Lane A asks (`doubles-unknown`), so lane B
decides.

| | route hunk 2 | routeSize |
|---|---|---|
| shared head cc4e509af0 | unreached (30 tries, 20 kept) | PASS-bounded |
| this lane | witness | WITNESS (49 tries, 32 kept, every target reached) |
| `LEAN_BREAK=w9dt-stall-bound` | unreached | PASS-bounded |

`tests/w9dt-stall-bound.mjs` checks three things:

- On a synthetic chain: a 16-guard chain is climbed past 10 tries to its end; a search that gains nothing stops at 10;
  the far cap holds.
- Route's hunk rows.
- routeSize.

`--break` exits 1.

## Open

- Draw-bound reach (three.js#34502~h2: the reaching input is the 64th draw): the draws, not the search.
- A program-made symbol key on a world handle (fake.mjs `get`: `typeof prop === 'symbol'` → undefined): svelte#17728~h1.
- Rendered units get no input search (`sawJsx`): gemini-cli#29612~h3.
- In the multi-hunk view, a PR change every input shows fills `WITNESS_SITES` with one site per climb step (the site
  key holds the candidate's end line), and the search stops at `sites held` before an unwitnessed goal hunk. The pair's
  first draft showed it. It does not decide this class (the cause stage reads the A runs), but it moves lean's own
  comment off the edit.
