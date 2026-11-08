# Lane w9g7: the replay counts on from the load; a far-indexed list prints sparse

Two defects of the writer (exec/new-test.mjs), found while reading lanes hs-survivor-search and hs-world-globals, fixed by the lead.

## 1. The replay of a case started the fake count again

A fake names each handle a call or `new` answers by the count of that path's calls and constructions (`new <path>#k`). Lane hs-load-closers-2 made the unit's own run count on from the load's (new-unit.mjs `pastLoad`): the load's `new Store()` is `#1`, the call's is `#2`, two objects as the program makes. The writer's replay of a case (`replayCase`: the mutant loop of `killsOf`, the survivor search's replay on the unit and on a survivor) cleared the counts after the load (`env.calls.clear()`), so the call's construction was named `#1` again and lean answered it with the load's object. On pair new_unit_test_load_made, `fresh` (`new Store() === store`) returned true in every replay against the case's false: the operator mutant (`!==`) and the changed-return mutant both replayed as the case did, 2 planted, 0 killed, where the proposed test (`expect(fresh()).toEqual(false)`) kills both in the runner. The reported kill count in the comment was wrong, and a survivor search's replay on the unit could refuse a sound case as unsettled.

Rule: the replay runs `pastLoad(env)` where the unit's run does, so the count goes on from the load's. LEAN_BREAK=w9g7-replay-past-load: the count starts again, as before.

Measured: pair new_unit_test_load_made fresh: before 2 planted, 0 killed; after 2 planted, 2 killed; under the break 0 killed.

## 2. A list read far into its indices printed one entry per index

`inputsOf` prints a handle read as a list as an array literal with one entry per index up to the largest read (`Array.from({ length: n })`, lane w9ec). An index no array length holds (three.js#34379: a read by a huge numeric index, 4294967296 or more) threw `Invalid array length` and the case was lost (`no source for a case`); an index far past the elements read (a thousand) printed a thousand `{}` entries.

Rule: past DENSE_LIST (64) elements the literal is sparse: `Object.assign(<base>, { "<index>": <element>, ... })`, the base `Array(n)` when the list's shape was read and n is an array length, `[]` otherwise. An element never read is absent (a hole), as it was never observed; below the bound the dense literal stays. LEAN_BREAK=w9g7-sparse-list: the dense literal, as before.

Measured: pair new_unit_test_sparse_index: far (index 4294967296) refused on the base, a proposed test with the rule; near (index 1000) a thousand-entry literal on the base, `Object.assign([], { "1000": {} })` with the rule; both red under the break.
