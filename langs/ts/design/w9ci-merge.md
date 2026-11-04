# w9ci: the early-exit and reach-limits work (w9bu) merged onto the shared head

w9bu's merge commit c74eeb0fc5 (`design/w9bu-merge.md`) holds w9bd (`design/w9bd-early-exit.md`: the exit climbs,
`fake-callable-member`, `withRecorded`, the zod range rule, the `unreached` record) and w9bf (the reach limits: the
instance draws of `exec/instances.mjs`, the quiet inputs of `exec/drives.mjs`, the loop growth `grow`, the for-in keys
`only`) on the old head 4b1d25a936. The shared head c8eb6a1eef has taken since then:

- w9bs (`design/w9bs-bounded-runs.md`: `jsdoc-this`, `fake-define`, the finite fake tree `fake-finite-depth`);
- w9bk (`design/w9bk-cpu-budget.md`: CPU budgets);
- w9bj (`design/w9bj-methods.md`: class members and their receivers);
- w9bm (`design/w9bm-world-decided.md`: the meet probes, the unblock changes, the world's answers set by a recipe);
- w9av through w9cb (`design/w9av-admitted-inputs.md`, `design/w9cb-merge.md`: stand-ins, `callCase`).

Git conflicted in four files: `exec/fake.mjs` (1 hunk), `exec/run.mjs` (5), `exec/search.mjs` (1) and `tests/break.mjs`
(1). Every hunk was two additions side by side, not two answers to one question. The merge keeps the head's shape in
each hunk and adds w9bu's mechanism to it. No mechanism of either side is dropped or rewritten. The merge adds no break
of its own: every w9bd, w9bf and w9bu mechanism stays behind its `LEAN_BREAK` name, as do the head's.

## The hunks

1. **`exec/fake.mjs` `answer`: the menu of a lazy read.**
   - Head (w9bs `fake-finite-depth`): past `FAKE_DEPTH` reads (or `FAKE_PATH` characters) a member is a leaf, `null`,
     on every input, before the menu is consulted. So a walk along the world's links ends.
   - w9bu (w9bd `fake-callable-member`): a member the running statement calls answers a fake (a function handle), not
     a dead value from the menu: `d === 0 || u < 0.55 || this.calledHere(path)`.
   - **Merged: the leaf first, then w9bd's condition.** The finite tree is the bound that makes a walk end; a member
     called past the depth bound is still a leaf. Below the bound, a called member is a handle as w9bd has it. A world
     recipe's answer (`worldSet`) still comes before both, as on both sides.
2. **`exec/search.mjs` `changeText`: how a recipe's change reads.**
   - Head (w9bm): a `world-kind` change reads `world <path> := <kind>` and a `world` change `world <path> = <value>`.
   - w9bu (w9bf `reach-loop-depth`): a `grow` change reads `<leaf> grow <count>`.
   - **Merged: both.** The world forms first, then the input forms with `set`/`push` values and `grow`'s count. The
     text is the recipe's key (`recipeKey`, w9bm's `meetKey`), so a grown recipe and a world-set recipe stay distinct.
     `applyChange` merged without a conflict: w9bm's world changes return before the holder walk, and w9bf's `grow` and
     `only` are cases of the walk.
3. **`tests/break.mjs` `MECHANISMS`.** The head added w9bs's three names, and w9bu added w9bf's four and w9bu's two.
   **Merged: all nine**, each under its lane's heading.
4. **`exec/run.mjs`, the imports.** The head imports w9bm's meet and unblock functions from `search.mjs`. w9bu imports
   `noteSource` (`called.mjs`) and `changedLines` (for the quiet inputs' `handedChange`). **Merged: the union.**
5. **`exec/run.mjs` `compileWithSites`, the compiled record.**
   - Head (w9bm `w9bm-module-state`): `stateCells: stateCellsOf(sf)`, the module's state cells.
   - w9bu (w9bf `reach-instanceof`): `classShim(original)` after `unitShim`, so the module's values of every
     `instanceof` operand are read back once it has loaded.
   - **Merged: both fields.** They read different things off the same compile.
6. **`exec/run.mjs` `sandbox`, the probes.**
   - Head (w9bm): the meet probes `ml`, `mz`, `m`.
   - w9bu (w9bd `search-past-exit`, w9bu `w9bu-own-called-now`): the value probe `v` also sets `ranOwn` when its site
     evaluates the change itself (`valueSites own`).
   - **Merged: the head's three meet probes, and w9bu's `v`.** The head's `v` was the base's line unchanged, so w9bu's
     `v` is the base's line plus `ranOwn`.
7. **`exec/run.mjs` `pairOf`, the reset before the call.**
   - Head (w9bm): the recipe's `world-kind` changes join the world's menu (`worldSet`). The meet state is cleared, and
     the recipe's world edits apply to answers the load already cached.
   - w9bu: `ranOwn = false` with the value probes' reset.
   - **Merged: the head's lines, with `ranOwn = false` in its value reset.**
8. **`exec/run.mjs`, the draws' record.**
   - Head (w9bm): `keepMeets` and `keepBlock` of each draw, and `drawHits` marks a draw whose meets were kept.
   - w9bu (w9bd): `exits.push(exitOf(...))`, and `worldStarts` carries `executed: ran0(sides)`. That is what
     `searchWorld`'s `pastExit` reads: every start ran the change on neither side.
   - **Merged: the head's meet and block lines and its `drawHits` record, then w9bd's exit and its `executed` start.**
     The fifth hunk, `run` in the reach search, merged without a conflict. w9bd's `ran0(a.sides)` sits before w9bm's
     `keepMeets`/`keepBlock`; they read different state.

## Places git merged without a conflict that both sides reach

- **`searchWorld` (`exec/search.mjs`).** w9bd's exit climbs (`pastExit`, `exitOrder`, `exitNext`) add starts to the
  queue and pass `threw || exit` to `worldMoves`. w9bm's world meets are input-search changes (`changesOf`, the reach
  search) and its untyped menu is `fake.mjs`'s. An exit climb reads `env.untyped` and the head's world edits like any
  other run of a world recipe.
- **`fake.mjs` `edited` (w9bm) against `calledHere` (w9bd).** `edited` runs on the value the menu (or the handle)
  gave, so a recipe's meet edit of a called member still applies.
- **w9bj's receivers against w9bf's instances.** w9bj draws a class member's receiver (`pickUnit`, `memberCases`).
  w9bf makes a parameter (or a drive argument) that the function tests with `instanceof` an instance of the class.
  They are different slots of the same call, and neither reads the other's.
- **w9av's stand-ins (`exec/new-unit.mjs`) against w9bd's `unreached` (`pr.mjs` row).** These are different paths: the
  new unit's draw, and a changed unit's pair.

## What the merge measures

The result file (`lane/w9ci-merge-result.md`) holds the check lines, the full suite against c8eb6a1eef, and the
before and after of each hard id on c8eb6a1eef and on the merged head.
