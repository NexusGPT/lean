# w9cn-var-in-subset: `var` joins lean's subset with function scope — result

Lane `w9cn-var-in-subset`, branch `lane/w9cn-var-in-subset` from c8eb6a1eef. Work dir `/root/da-bench/w9cn/work`.

## 1. Census (before the mechanism; lean c8eb6a1eef's lint)

**Which units.** I could not identify "the 8 dev PRs" named in the brief, so the census reads every unit a frozen lean
record refused for `var`, in two places:
- **dev**: the dev-split PRs (the fire table's `input_prs`) whose frozen lean record (`calib/records/lean/<pr>.json`) has a
  `refused:var` row. That is 15 PRs, all svelte, 62 units (a `covered-by` row is counted with its owner).
- **hard**: the hard set's 36 mutant records (`/root/da-bench/hour/hard-9168ebf6b2-da19c7c3d606-1`). Only 2 of them
  have `refused:var` rows (svelte#17728~h2, svelte#18326~h2), 5 units in all.

**How.** Each unit was read at its commit with its own project. The census worktree checks out that commit's
`packages/svelte/src` (`/root/da-bench/w9cn/work/census-wt`) and runs c8eb6a1eef's `lintFile` with the svelte tsconfig.
The `var` cases come from the syntax tree, one function scope at a time:
- *read before*: a use that sits before the first declaration;
- *redeclared*: two or more `var`s of the same name in one function;
- *loop closure*: a `var` declared in a loop and read by a closure made inside that loop;
- *outside its block*: a use outside the block or case clause that declares it, which a `let` would not see;
- *module-level var in file*: the number of top-level `var` statements in the unit's file.

Script: `/root/da-bench/w9cn/work/scripts/census.mjs`. Data: `census-base-project.json`.

**Summary**

| set | units | records | refused by `var` alone | own `var` names | read before | redeclared | loop closure | outside its block | only plain `var`s | `var` only in a same-file callee |
|---|---|---|---|---|---|---|---|---|---|---|
| dev | 62 | 15 | 40 | 311 | 1 unit | 0 | 0 | 12 units | 46 | 4 |
| hard | 5 | 2 | 2 | 38 | 0 | 0 | 0 | 0 | 4 | 1 |

- Module-level `var`: 11 of the 35 (file, commit) pairs read have one or more, 31 statements in all.
- The other rules that refuse the remaining dev units: reference-equality 14, prototype 4, promise 3, promise-pending 3,
  async-callback 2, this 2, unsupported-operator 1, definite-assignment 1.
- Hard set: neither truth unit is refused by `var` alone. handle_event_propagation (17728~h2) is also refused by `this`
  and reference-equality; flatten (18326~h2) by async-callback. Letting `var` in therefore cannot, alone, change a
  hard-set truth unit from refused to admitted.
- A *plain* `var` is one where `let` keeps its meaning: one declaration, every use after it and inside its block, no
  hoisted reader, no closure made in a loop.

**Per unit**

| set | record | commit | file | unit | var alone | other refusing rules | own var names | read before | redeclared | loop closure | outside its block | module-level var in file |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| dev | svelte#17642 | 6d4dfb18fe | internal/client/dom/blocks/key.js | key | yes | - | 3 | - | - | - | - | 0 |
| dev | svelte#17662 | 55fbae13d8 | internal/client/dom/blocks/if.js | if_block | yes | - | 5 | - | - | - | - | 0 |
| dev | svelte#17662 | 55fbae13d8 | internal/client/dom/hydration.js | skip_nodes | yes | - | 4 | - | - | - | - | 0 |
| dev | svelte#17672 | 584d271790 | internal/client/dom/blocks/boundary.js | Boundary.constructor | yes | - | 1 | - | - | - | - | 1 |
| dev | svelte#17672 | 584d271790 | internal/client/dom/blocks/boundary.js | Boundary.error | yes | - | 5 | - | - | - | - | 1 |
| dev | svelte#17672 | 584d271790 | internal/client/dom/blocks/boundary.js | boundary | yes | - | 0 (the var is in a same-file callee, line 63) | - | - | - | - | 1 |
| dev | svelte#17672 | 584d271790 | internal/client/render.js | _mount | no | reference-equality | 14 | - | - | - | - | 0 |
| dev | svelte#17672 | 584d271790 | legacy/legacy-client.js | Svelte4Component.constructor | no | prototype | 3 | - | - | - | - | 0 |
| dev | svelte#17674 | 91243492ed | internal/shared/utils.js | exclude_from_object | no | prototype | 3 | - | - | - | - | 12 |
| dev | svelte#17719 | 02a8f390bf | internal/client/dom/blocks/boundary.js | Boundary.constructor | yes | - | 1 | - | - | - | - | 1 |
| dev | svelte#17719 | 02a8f390bf | internal/client/dom/blocks/boundary.js | Boundary.error | yes | - | 4 | - | - | - | - | 1 |
| dev | svelte#17728 | 3516086a9e | internal/client/dom/elements/events.js | handle_event_propagation | no | reference-equality, this | 15 | - | - | - | - | 0 |
| dev | svelte#17728 | 3516086a9e | internal/client/render.js | _mount | no | reference-equality | 14 | - | - | - | - | 0 |
| dev | svelte#17865 | ea3b7230c5 | internal/client/reactivity/deriveds.js | async_derived | no | promise, promise-pending, reference-equality | 7 | - | - | - | decrement_pending@148 | 0 |
| dev | svelte#17885 | 9df415ccf3 | internal/client/dom/elements/bindings/this.js | bind_this | no | reference-equality | 4 | - | - | - | - | 0 |
| dev | svelte#17885 | 9df415ccf3 | internal/client/reactivity/effects.js | destroy_effect | yes | - | 3 | - | - | - | - | 0 |
| dev | svelte#17885 | 9df415ccf3 | internal/client/reactivity/props.js | prop | no | definite-assignment, prototype | 16 | - | - | - | - | 0 |
| dev | svelte#17921 | 4420e673b7 | internal/client/reactivity/deriveds.js | derived | yes | - | 1 | - | - | - | - | 0 |
| dev | svelte#17921 | 4420e673b7 | internal/client/reactivity/deriveds.js | execute_derived | yes | - | 3 | - | - | - | - | 0 |
| dev | svelte#18037 | 4c0a4581cd | internal/client/reactivity/batch.js | fork | yes | - | 8 | - | - | - | source@1185 | 2 |
| dev | svelte#18037 | 4c0a4581cd | internal/client/reactivity/deriveds.js | update_derived | yes | - | 1 | - | - | - | - | 0 |
| dev | svelte#18037 | 4c0a4581cd | internal/client/reactivity/sources.js | internal_set | yes | - | 1 | - | - | - | - | 0 |
| dev | svelte#18205 | 14e6437d03 | internal/client/dom/blocks/svelte-head.js | head | yes | - | 4 | - | - | - | - | 0 |
| dev | svelte#18205 | 14e6437d03 | internal/client/reactivity/batch.js | fork | yes | - | 8 | - | - | - | source@1376 | 2 |
| dev | svelte#18205 | 14e6437d03 | internal/client/reactivity/deriveds.js | async_derived | no | promise, promise-pending | 8 | - | - | - | decrement_pending@187 | 0 |
| dev | svelte#18326 | c84ceb8676 | internal/client/reactivity/async.js | flatten | no | async-callback | 6 | - | - | - | - | 0 |
| dev | svelte#18326 | c84ceb8676 | internal/client/reactivity/effects.js | destroy_effect | yes | - | 3 | - | - | - | - | 0 |
| dev | svelte#18336 | a4f62cb851 | reactivity/url-search-params.js | SvelteURLSearchParams.set | yes | - | 2 | - | - | - | - | 0 |
| dev | svelte#18618 | 5d087cfdb3 | internal/client/dom/elements/attributes.js | set_attributes | no | prototype, this | 16 | - | - | - | key@317 | 1 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/dom/blocks/await.js | await_block | no | reference-equality | 17 | - | - | - | - | 0 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/dom/blocks/branches.js | BranchManager.ensure | no | reference-equality | 5 | - | - | - | - | 0 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/dom/blocks/each.js | destroy_effects | no | reference-equality | 3 | - | - | - | - | 1 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/dom/blocks/each.js | each | no | unsupported-operator | 24 | state@457 | - | - | key@340, item@350 | 1 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/dom/operations.js | should_defer_append | yes | - | 2 | - | - | - | - | 5 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/reactivity/async.js | capture | yes | - | 6 | - | - | - | previous_dev_stack@143 | 1 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/reactivity/async.js | flatten | no | async-callback | 6 | - | - | - | - | 1 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/reactivity/async.js | resume_batch | yes | - | 2 | - | - | - | - | 1 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/reactivity/async.js | run | yes | - | 5 | - | - | - | - | 1 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/reactivity/batch.js | Batch.constructor | yes | - | 0 (the var is in a same-file callee, line 385) | - | - | - | - | 3 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/reactivity/batch.js | Batch.enqueue | yes | - | 1 | - | - | - | - | 3 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/reactivity/batch.js | Batch.mark | yes | - | 4 | - | - | - | - | 3 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/reactivity/batch.js | Batch.overtake | yes | - | 0 (the var is in a same-file callee, line 1055) | - | - | - | - | 3 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/reactivity/batch.js | Batch.rerun | yes | - | 1 | - | - | - | - | 3 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/reactivity/batch.js | Batch.unskip_effect | yes | - | 3 | - | - | - | e@447 | 3 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/reactivity/batch.js | eager | yes | - | 4 | - | - | - | - | 3 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/reactivity/batch.js | has_pending_batches | no | reference-equality | 1 | - | - | - | - | 3 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/reactivity/batch.js | own_value | yes | - | 1 | - | - | - | - | 3 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/reactivity/batch.js | read_batch_local_value | yes | - | 2 | - | - | - | - | 3 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/reactivity/deriveds.js | async_derived | no | promise, promise-pending, reference-equality | 8 | - | - | - | decrement_pending@214 | 0 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/reactivity/deriveds.js | update_derived | yes | - | 1 | - | - | - | - | 0 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/reactivity/effects.js | block | yes | - | 1 | - | - | - | - | 0 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/reactivity/effects.js | create_effect | no | reference-equality | 4 | - | - | - | - | 0 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/reactivity/sources.js | internal_set | yes | - | 1 | - | - | - | - | 2 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/reactivity/sources.js | invalidate | yes | - | 0 (the var is in a same-file callee, line 364) | - | - | - | - | 2 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/reactivity/sources.js | mark_reactions | no | reference-equality | 9 | - | - | - | - | 2 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/reactivity/sources.js | source | yes | - | 1 | - | - | - | - | 2 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/runtime.js | get | no | reference-equality | 12 | - | - | - | trace@676 | 0 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/runtime.js | is_dirty | yes | - | 6 | - | - | - | - | 0 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/runtime.js | keep_dependencies | yes | - | 2 | - | - | - | i@394 | 0 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/runtime.js | schedule_possible_effect_self_invalidation | no | reference-equality | 3 | - | - | - | - | 0 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/runtime.js | update_dependencies | yes | - | 2 | - | - | - | - | 0 |
| dev | svelte#18881 | 2fcd4574d4 | internal/client/runtime.js | update_effect | yes | - | 11 | - | - | - | previous_component_fn@507, previous_stack@509 | 0 |
| hard | svelte#17728~h2 | 3516086a9e | internal/client/dom/elements/events.js | handle_event_propagation | no | reference-equality, this | 15 | - | - | - | - | 0 |
| hard | svelte#17728~h2 | 3516086a9e | internal/client/render.js | _mount | no | reference-equality | 14 | - | - | - | - | 0 |
| hard | svelte#18326~h2 | c84ceb8676 | internal/client/reactivity/async.js | flatten | no | async-callback | 6 | - | - | - | - | 0 |
| hard | svelte#18326~h2 | c84ceb8676 | internal/client/reactivity/effects.js | destroy_effect | yes | - | 3 | - | - | - | - | 0 |
| hard | svelte#18326~h2 | c84ceb8676 | internal/client/reactivity/effects.js | template_effect | yes | - | 0 (the var is in a same-file callee, line 388) | - | - | - | - | 0 |
