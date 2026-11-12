# hs-reach-rest: the changed line is reached (the stops left after hs-planted-reach, hs-reach-chains, hs-reach-joint)

Lane hs-reach-rest (2026-11-12), from d576911e35. The yardstick: the hard set's planted bugs whose changed statement no
input completes (three.js#34734~h3, node#66154~h2, cline#13974~h1, cline#14501~h2, n8n#42117~h2, svelte#18330~h3) and
the 38-PR coverage run's `proof/unreached-change` rows. Census, commands and every number:
/root/lanes/hs-reach-rest/final.md.

## What the census says

Each of the six bugs stops at a shape of its own (a waiting run the search drops; a filter's conjunction of four meets on
one world record; a bit test of a handle against a platform constant; module singletons; a `Set.has` of an input's id on
a callee's list; a module cell's fault). The real rows hold one shape twice: a rendered component's switch on a prop of a
union of many texts (react#36944 ButtonIcon and Icon), where the search never ran at all.

## The rule: the input search runs on a rendered unit (exec/run.mjs searchJsx)

Claim: a rendered unit's props are its inputs as a parent component hands them, and a prop value no draw gave (one
literal of a union larger than the draws, a flag set with another) is a change of the input search like any input's.
The search skipped every rendered unit (design/w3c-search-inputs.md: "its handler sequences and the finite lane are its
search"), so a changed case of a component's switch the draws missed was never reached. Each search run renders twice
(the purity check) and an impure or harness stop is a skip, as for a draw. The first search and its turns run; the late
phase and the world search are unchanged (the world search still skips a rendered unit). hs-host tried the same lift
(design/hs-host-rerender-world.md) and found no gain on gemini-cli#29612~h3 (a stubbed hook's member, a world answer);
here the real row react#36944 ButtonIcon goes from no search (stop "rendered unit", 0 tries) to WITNESS (the prop `type`
set to 'find').

What would prove it wrong: (1) a render-impure REFUSE or a lost hit on a component through the search's renders (the
all-108 and easy passes; Checkmate's components); (2) a component unit over its time bound.

Break: LEAN_BREAK=hs-reach-rest-rendered. Pair: search_rendered_props (PASS-bounded on d576911e35 and under the break).

## Not built, each with the line of lean that stops it

- Built, not landed (no measured gain): a search run that ends waiting is a search entry (search.mjs searchInputs, run.mjs
  waitsAlike; LEAN_BREAK=hs-reach-rest-waits; pair search_waiting_run, red on d576911e35). The patch with its pair:
  /root/lanes/hs-reach-rest/measure/both-rules.patch (the search.mjs hunk, the run.mjs `waits` flag, the pair).
  Its claim, as built:
  Claim: a run whose two sides both stop awaiting a promise nothing settles (run.mjs's Unsettled stop: no world call, no
  timer can settle it) compared nothing, so its targets stay unreached, but it ran the unit past every gate it took: the
  reads it made past them (a member read only there, the value that settles the wait) are moves no other entry lists.
  The search dropped every `skip` run with the moves its reads opened. Now such a run is kept as an entry once per target
  outcome no kept waiting run hit before. A timed-out loop (a CallTimeout, a CPU stop) stays dropped: its children would
  pay the whole timeout each.
  What would prove it wrong: (1) a target counted reached by a waiting run (the reach row would claim a statement no
  compared input completed); (2) a hit lost through the tries the kept entries take (the all-108 and easy passes).
  Break: LEAN_BREAK=hs-reach-rest-waits. Pair: search_waiting_run (PASS-bounded on d576911e35 and under the break).

- node#66154~h2: past the kept waiting run its children wait again (`get arg1[Symbol(kState)].writer` / `.state`):
  the pipe's loop awaits the fake writable's own promise; reaching `complete()` needs the destination's state answered
  other than 'writable' at the shutdown, on a run that does not wait first.
- cline#14501~h2: the filter `session.title === recoveryTitle && repoUrl === input.repoUrl && modelId === ...` on a
  fetched list's element: four meets on one world record; the search spends 454 of 600 tries rebuilding one chain with
  token-text variants (search.mjs: no bound on an entry's re-made prefixes).
- three.js#34734~h3: `usage & GPUBufferUsage.INDEX` with `usage` a handle (its JSDoc type is the platform's namespace
  object) and the constant a platform global's member: no numeric move on a handle operand of `&`.
- n8n#42117~h2: `new Set(callee().incomplete).has(requirement.id)`: a Set the program builds from a world list is no
  lookup site (fake.mjs listLookup reads a world list's own indexOf/includes only).
- cline#13974~h1, svelte#18330~h3: module state (singletons, a cell another module's setup writes).
