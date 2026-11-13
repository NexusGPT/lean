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

## Built, not landed: a receiver's collection a lookup reads holds the argument (receiver seeds)

Patch with its pair (search_receiver_seed, red on d576911e35): /root/lanes/hs-reach-rest/measure/unlanded-seeds.patch.

Claim: a method that answers only for what an earlier call registered (`if (!this.activeSnapshots.has(baseSnapshot))
throw`, `this.sessions.get(id)`) is run by lane B on a receiver holding the constructor's empty collection, so every
input stops at the lookup and nothing past it is reached. The earlier call is part of the world the method assumes.
For each lookup `this.<field>.has(x)` / `.get(x)` in the unit's own body whose argument is a parameter or a member path
of one, the search may change the entry by `this.<field> holds argN...`: before the call the receiver's Set or WeakSet
takes the argument, a Map or WeakMap an entry of it (the value a handle of the world). Syntax gives the place; the run
gives the collection (a field that holds no such collection is left as it is). Private names are skipped. A seed
stands for an earlier call, so only a field some method of the class other than the constructor fills (`this.<field>.add(…)`,
`.set(…)`) is seeded.

What would prove it wrong: (1) a witness whose recipe seeds a collection the class's own methods can never fill with
that argument (a method fills the field, but never with a value of the argument's kind); (2) a hit lost through the tries the seeds take (the all-108 and easy passes).

Break: LEAN_BREAK=hs-reach-rest-seeds. Pair: search_receiver_seed (PASS-bounded on d576911e35 and under the break).

Measured: typescript-go#4642~h3's lane B becomes a WITNESS (search try 6: `this.activeSnapshots holds arg0`; the parent's
Set ends `{arg0}`, the candidate's keeps the temporary snapshot the planted change no longer deletes), in 53 s with
check.mjs's witness-site lint skipped (a debug copy). As it stands the unit check gives no verdict (600 s cap): after a
lane B witness with a candidate site check.mjs runs `lintFile(candidate, null, { project })` (check.mjs:128-136), a
project-mode lint outside the unit's bound that took more than 14 minutes alone on that file under the machine's load.
That cost is check.mjs's, not this rule's; with it bounded the rule gains the bug. No verdict moved on the 108 or the 75.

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
- typescript-go#3436~h3: `activeEditor?.document !== document`, a module member chain (`vscode.window.activeTextEditor`)
  against the drawn input object: search.mjs meetPairOf gives no meet for two objects compared by identity, and
  fake.mjs answer() returns a handle for every `module:` member read before any world setting applies.
- n8n#41825~h3: `this.countingStores.get(req)` inside the handler the unit returns (a drive's argument, not a
  parameter): the receiver-seed shape, out of the seeds' reach as built.
- Built, not landed (no measured gain): the search's `seen` keyed by the recipe's run (world changes in path order;
  250 of 600 tries on cline#14501~h2 were reorderings), /root/lanes/hs-reach-rest/measure/unlanded-permuted.patch; a meet change climbed when its
  run executes a statement no run executed before (n8n#42117~h2 climbs, then stops at its typed draw `usedBy: {}`),
  /root/lanes/hs-reach-rest/measure/unlanded-novel.patch; a search run that ends waiting kept as an entry (above).

