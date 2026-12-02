# w9cn2-var-hoisting: `var` read with JavaScript's own scope — result

Lane `w9cn2-var-hoisting`, branch `lane/w9cn2-var-hoisting` from the shared head 473b47d30f. Work dir `/root/da-bench/w9cn2/work`.

## 1. Census (before the mechanism)

**Which units.** Every lean row with `coverage: refused:var`:
- **dev**: the 266 dev PRs (`calib/tables/fire.json` `input_prs`), frozen records `calib/records/lean/<pr>.json`: **86 units on 15 PRs, all sveltejs/svelte** (58 rows say `` `var` is outside the subset; use let or const ``, 4 say the same "raised at line N, outside this unit" (the `var` is in a same-file callee), 19 are `covered-by: <owner>` rows, 4 `private-brand`, 1 `candidate runner exited 1`).
- **easy** (`hour/s75-ba9f05c29a-daeb79909582-1`, 74 instances): **0** rows refused by `var`.
- **hard** (`hour/hard-ba9f05c29a-daeb79909582-1`, 32 instances): **3 units on 3 records**: svelte#17728~h2 `handle_event_propagation`, svelte#17921~h2 `execute_derived`, svelte#18326~h2 `flatten`, all WITNESS with coverage refused:var.
- **The hard id of the brief.** There is no `n8n#41728~h2` in the hard set (`bench/hard/instances/` has no n8n#41728 at all). w9cn's hard row was **svelte#17728~h2** (`/root/lanes/w9cn-var-in-subset/final.md` lines 34-35); that is the id measured below.

**How.** `scripts/census.mjs` reads each unit's file at the PR head (`head_commit` of the record; the instance's `head` for a hard id) from the svelte git, builds a one-file program, resolves every use of each `var` binding by symbol and gives each binding its shapes. A row whose reason says "raised at line N" is read in the same-file unit holding line N.
- *block-local*: every use after the declaration and inside the block, case clause, or loop (for a header) that holds it;
- *after block*: a use outside that block;
- *read before*: a use before the first declaration;
- *loop closure*: declared in a loop or loop header and read by a closure made inside that loop;
- *redeclared*: two or more `var`s of the name in one function;
- *module*: declared at module level.

**Summary**

| set | units | records | `var` bindings | block-local only | after its block | read before | loop closure | redeclared | module | units: only block-local vars | units with an after-block var | units with a read-before var | units with no own var (covered-by owner, private-brand) |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| dev | 86 | 15 | 423 | 409 | 12 | 2 | 0 | 0 | 0 | 68 | 11 | 2 | 5 |
| easy | 0 | 0 | - | - | - | - | - | - | - | - | - | - | - |
| hard | 3 | 3 | 24 | 24 | 0 | 0 | 0 | 0 | 0 | 3 | 0 | 0 | 0 |

Data: `/root/da-bench/w9cn2/work/census-before.json`. Per unit (the vars with a shape other than block-local named `name@line`):

| set | record | file | unit | verdict | reason (record) | vars | block-local | after block | read before | loop closure | redeclared | module |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| dev | svelte#17642 | internal/client/dom/blocks/key.js | key | PASS-bounded | `var` is outside the subset; use let or const | 3 | 3 | - | - | - | - | - |
| dev | svelte#17642 | internal/client/dom/blocks/key.js | key/block()#0 | PASS-bounded | covered-by: key | 1 | 1 | - | - | - | - | - |
| dev | svelte#17662 | internal/client/dom/blocks/if.js | if_block | WITNESS | `var` is outside the subset; use let or const | 5 | 5 | - | - | - | - | - |
| dev | svelte#17662 | internal/client/dom/blocks/if.js | if_block/block()#0 | WITNESS | covered-by: if_block | 1 | 1 | - | - | - | - | - |
| dev | svelte#17662 | internal/client/dom/hydration.js | skip_nodes | PASS-bounded | `var` is outside the subset; use let or const | 4 | 4 | - | - | - | - | - |
| dev | svelte#17662 | packages/svelte/tests/snapshot/samples/async-if-chain/_expected/client/index.svelte.js | Async_if_chain/$.async()#3@1 | ASK | covered-by: Async_if_chain | 6 | 6 | - | - | - | - | - |
| dev | svelte#17662 | packages/svelte/tests/snapshot/samples/async-if-chain/_expected/client/index.svelte.js | Async_if_chain/$.async()#3@2 | ASK | covered-by: Async_if_chain | 11 | 11 | - | - | - | - | - |
| dev | svelte#17662 | packages/svelte/tests/snapshot/samples/async-if-chain/_expected/client/index.svelte.js | Async_if_chain/$.async()#3@3 | ASK | covered-by: Async_if_chain | 11 | 11 | - | - | - | - | - |
| dev | svelte#17662 | packages/svelte/tests/snapshot/samples/async-if-chain/_expected/client/index.svelte.js | Async_if_chain/$.async()#3@4 | ASK | covered-by: Async_if_chain | 6 | 6 | - | - | - | - | - |
| dev | svelte#17672 | internal/client/dom/blocks/boundary.js | boundary (callee Boundary.constructor) | PASS-bounded | `var` is outside the subset; use let or const (raised at line 149, out | 1 | 1 | - | - | - | - | - |
| dev | svelte#17672 | internal/client/dom/blocks/boundary.js | Boundary.constructor | PASS-bounded | `var` is outside the subset; use let or const | 1 | 1 | - | - | - | - | - |
| dev | svelte#17672 | internal/client/dom/blocks/boundary.js | Boundary.error | ASK | private-brand: Boundary holds a private name, so its receiver is an in | 5 | 5 | - | - | - | - | - |
| dev | svelte#17672 | internal/client/dom/blocks/boundary.js | Boundary.error/queue_micro_task()#0 | ASK | covered-by: Boundary.error | 1 | 1 | - | - | - | - | - |
| dev | svelte#17672 | internal/client/render.js | _mount | PASS-bounded | `var` is outside the subset; use let or const | 14 | 14 | - | - | - | - | - |
| dev | svelte#17672 | internal/client/render.js | _mount/component_root()#0 | PASS-bounded | covered-by: _mount | 12 | 12 | - | - | - | - | - |
| dev | svelte#17672 | internal/client/render.js | _mount/component_root()#0/boundary()#2 | PASS-bounded | covered-by: _mount/component_root()#0 | 1 | 1 | - | - | - | - | - |
| dev | svelte#17672 | legacy/legacy-client.js | Svelte4Component.constructor | PASS-bounded | `var` is outside the subset; use let or const | 3 | 3 | - | - | - | - | - |
| dev | svelte#17674 | internal/shared/utils.js | exclude_from_object | NEW | `var` is outside the subset; use let or const | 3 | 3 | - | - | - | - | - |
| dev | svelte#17719 | internal/client/dom/blocks/boundary.js | Boundary.constructor | PASS-bounded | `var` is outside the subset; use let or const | 1 | 1 | - | - | - | - | - |
| dev | svelte#17719 | internal/client/dom/blocks/boundary.js | Boundary.error | ASK | private-brand: Boundary holds a private name, so its receiver is an in | 4 | 4 | - | - | - | - | - |
| dev | svelte#17719 | internal/client/dom/blocks/boundary.js | Boundary.error/queue_micro_task()#0/this.#run()#0 | ASK | covered-by: Boundary.error/queue_micro_task()#0 | 1 | 1 | - | - | - | - | - |
| dev | svelte#17719 | internal/client/dom/blocks/boundary.js | Boundary.error/queue_micro_task()#0/this.#run()#0/branch()#0 | ASK | covered-by: Boundary.error/queue_micro_task()#0/this.#run()#0 | 1 | 1 | - | - | - | - | - |
| dev | svelte#17728 | internal/client/dom/elements/events.js | handle_event_propagation | PASS-bounded | `var` is outside the subset; use let or const | 15 | 15 | - | - | - | - | - |
| dev | svelte#17728 | internal/client/render.js | _mount | PASS-bounded | `var` is outside the subset; use let or const | 14 | 14 | - | - | - | - | - |
| dev | svelte#17728 | internal/client/render.js | _mount/component_root()#0 | PASS-bounded | covered-by: _mount | 12 | 12 | - | - | - | - | - |
| dev | svelte#17865 | internal/client/reactivity/deriveds.js | async_derived | PASS-bounded | `var` is outside the subset; use let or const | 7 | 6 | decrement_pending@148 | - | - | - | - |
| dev | svelte#17865 | internal/client/reactivity/deriveds.js | async_derived/async_effect()#0 | PASS-bounded | covered-by: async_derived | 3 | 2 | decrement_pending@148 | - | - | - | - |
| dev | svelte#17885 | internal/client/dom/elements/bindings/this.js | bind_this | WITNESS | `var` is outside the subset; use let or const | 4 | 4 | - | - | - | - | - |
| dev | svelte#17885 | internal/client/dom/elements/bindings/this.js | bind_this/effect()#0 | WITNESS | covered-by: bind_this | 2 | 2 | - | - | - | - | - |
| dev | svelte#17885 | internal/client/reactivity/effects.js | destroy_effect | WITNESS | `var` is outside the subset; use let or const | 3 | 3 | - | - | - | - | - |
| dev | svelte#17885 | internal/client/reactivity/props.js | prop | PASS-bounded | `var` is outside the subset; use let or const | 16 | 16 | - | - | - | - | - |
| dev | svelte#17921 | internal/client/reactivity/deriveds.js | derived | PASS-bounded | `var` is outside the subset; use let or const | 1 | 1 | - | - | - | - | - |
| dev | svelte#17921 | internal/client/reactivity/deriveds.js | execute_derived | WITNESS | `var` is outside the subset; use let or const | 3 | 3 | - | - | - | - | - |
| dev | svelte#18037 | internal/client/reactivity/batch.js | fork | PASS-bounded | `var` is outside the subset; use let or const | 8 | 8 | - | - | - | - | - |
| dev | svelte#18037 | internal/client/reactivity/deriveds.js | update_derived | WITNESS | `var` is outside the subset; use let or const | 1 | 1 | - | - | - | - | - |
| dev | svelte#18037 | internal/client/reactivity/sources.js | internal_set | WITNESS | `var` is outside the subset; use let or const | 1 | 1 | - | - | - | - | - |
| dev | svelte#18205 | internal/client/dom/blocks/svelte-head.js | head | PASS-bounded | `var` is outside the subset; use let or const | 4 | 4 | - | - | - | - | - |
| dev | svelte#18205 | internal/client/dom/blocks/svelte-head.js | head/block()#0 | PASS-bounded | covered-by: head | 1 | 1 | - | - | - | - | - |
| dev | svelte#18205 | internal/client/dom/blocks/svelte-head.js | head/block()#0/branch()#0 | PASS-bounded | covered-by: head/block()#0 | 0 | 0 | - | - | - | - | - |
| dev | svelte#18205 | internal/client/reactivity/batch.js | fork | PASS-bounded | `var` is outside the subset; use let or const | 8 | 8 | - | - | - | - | - |
| dev | svelte#18205 | internal/client/reactivity/deriveds.js | async_derived | PASS-bounded | `var` is outside the subset; use let or const | 8 | 7 | decrement_pending@187 | - | - | - | - |
| dev | svelte#18205 | internal/client/reactivity/deriveds.js | async_derived/async_effect()#0 | PASS-bounded | covered-by: async_derived | 4 | 3 | decrement_pending@187 | - | - | - | - |
| dev | svelte#18326 | internal/client/reactivity/async.js | flatten | WITNESS | `var` is outside the subset; use let or const | 6 | 6 | - | - | - | - | - |
| dev | svelte#18326 | internal/client/reactivity/effects.js | destroy_effect | WITNESS | `var` is outside the subset; use let or const | 3 | 3 | - | - | - | - | - |
| dev | svelte#18336 | reactivity/url-search-params.js | SvelteURLSearchParams.set | PASS-bounded | `var` is outside the subset; use let or const | 2 | 2 | - | - | - | - | - |
| dev | svelte#18336 | reactivity/url-search-params.js | SvelteURLSearchParams.set/previous.some()#0 | PASS-bounded | covered-by: SvelteURLSearchParams.set | 0 | 0 | - | - | - | - | - |
| dev | svelte#18618 | internal/client/dom/elements/attributes.js | set_attributes | PASS-bounded | `var` is outside the subset; use let or const | 16 | 16 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/dom/blocks/await.js | await_block | WITNESS | `var` is outside the subset; use let or const | 17 | 16 | - | effect@69 | - | - | - |
| dev | svelte#18881 | internal/client/dom/blocks/await.js | await_block/block()#0 | WITNESS | covered-by: await_block | 8 | 8 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/dom/blocks/branches.js | BranchManager.ensure | ASK | private-brand: BranchManager holds a private name, so its receiver is  | 5 | 5 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/dom/blocks/branches.js | BranchManager.ensure/branch()#0@1 | ASK | covered-by: BranchManager.ensure | 0 | 0 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/dom/blocks/each.js | destroy_effects | PASS-bounded | `var` is outside the subset; use let or const | 3 | 3 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/dom/blocks/each.js | each | PASS-bounded | `var` is outside the subset; use let or const | 24 | 23 | - | state@457 | - | - | - |
| dev | svelte#18881 | internal/client/dom/blocks/each.js | each/block()#0 | PASS-bounded | covered-by: each | 11 | 11 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/dom/operations.js | should_defer_append | PASS-bounded | `var` is outside the subset; use let or const | 2 | 2 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/reactivity/async.js | flatten | PASS-bounded | `var` is outside the subset; use let or const | 6 | 6 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/reactivity/async.js | capture | PASS-bounded | `var` is outside the subset; use let or const | 6 | 5 | previous_dev_stack@143 | - | - | - | - |
| dev | svelte#18881 | internal/client/reactivity/async.js | resume_batch | NEW | `var` is outside the subset; use let or const | 2 | 2 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/reactivity/async.js | resume_batch/signals.some()#0 | NEW | covered-by: resume_batch | 0 | 0 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/reactivity/async.js | run | PASS-bounded | `var` is outside the subset; use let or const | 5 | 5 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/reactivity/batch.js | read_batch_local_value | NEW | `var` is outside the subset; use let or const | 2 | 2 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/reactivity/batch.js | own_value | NEW | `var` is outside the subset; use let or const | 1 | 1 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/reactivity/batch.js | has_pending_batches | NEW | `var` is outside the subset; use let or const | 1 | 1 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/reactivity/batch.js | Batch.constructor (callee Batch.enqueue) | WITNESS | `var` is outside the subset; use let or const (raised at line 394, out | 1 | 1 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/reactivity/batch.js | Batch.enqueue | NEW | `var` is outside the subset; use let or const | 1 | 1 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/reactivity/batch.js | Batch.unskip_effect | WITNESS | `var` is outside the subset; use let or const | 3 | 2 | e@447 | - | - | - | - |
| dev | svelte#18881 | internal/client/reactivity/batch.js | Batch.mark | NEW | `var` is outside the subset; use let or const | 4 | 4 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/reactivity/batch.js | Batch.overtake (callee Batch.mark) | NEW | `var` is outside the subset; use let or const (raised at line 802, out | 4 | 4 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/reactivity/batch.js | Batch.overtake/[...this.current].every()#0 | NEW | covered-by: Batch.overtake | 0 | 0 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/reactivity/batch.js | Batch.rerun | ASK | candidate runner exited 1:  | 1 | 1 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/reactivity/batch.js | eager | PASS-bounded | `var` is outside the subset; use let or const | 4 | 4 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/reactivity/deriveds.js | async_derived | PASS-bounded | `var` is outside the subset; use let or const | 8 | 7 | decrement_pending@214 | - | - | - | - |
| dev | svelte#18881 | internal/client/reactivity/deriveds.js | async_derived/async_effect()#0 | PASS-bounded | covered-by: async_derived | 4 | 3 | decrement_pending@214 | - | - | - | - |
| dev | svelte#18881 | internal/client/reactivity/deriveds.js | update_derived | PASS-bounded | `var` is outside the subset; use let or const | 1 | 1 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/reactivity/effects.js | create_effect | WITNESS | `var` is outside the subset; use let or const | 4 | 4 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/reactivity/effects.js | block | WITNESS | `var` is outside the subset; use let or const | 1 | 1 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/reactivity/sources.js | source | WITNESS | `var` is outside the subset; use let or const | 1 | 1 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/reactivity/sources.js | internal_set | WITNESS | `var` is outside the subset; use let or const | 1 | 1 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/reactivity/sources.js | invalidate (callee mark_reactions) | WITNESS | `var` is outside the subset; use let or const (raised at line 383, out | 9 | 9 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/reactivity/sources.js | mark_reactions | WITNESS | `var` is outside the subset; use let or const | 9 | 9 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/runtime.js | is_dirty | PASS-bounded | `var` is outside the subset; use let or const | 6 | 6 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/runtime.js | schedule_possible_effect_self_invalidation | PASS-bounded | `var` is outside the subset; use let or const | 3 | 3 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/runtime.js | update_dependencies | PASS-bounded | `var` is outside the subset; use let or const | 2 | 2 | - | - | - | - | - |
| dev | svelte#18881 | internal/client/runtime.js | keep_dependencies | NEW | `var` is outside the subset; use let or const | 2 | 1 | i@394 | - | - | - | - |
| dev | svelte#18881 | internal/client/runtime.js | update_effect | PASS-bounded | `var` is outside the subset; use let or const | 11 | 9 | previous_component_fn@507, previous_stack@509 | - | - | - | - |
| dev | svelte#18881 | internal/client/runtime.js | get | PASS-bounded | `var` is outside the subset; use let or const | 12 | 11 | trace@676 | - | - | - | - |
| hard | svelte#17728~h2 | internal/client/dom/elements/events.js | handle_event_propagation | WITNESS | `var` is outside the subset; use let or const | 15 | 15 | - | - | - | - | - |
| hard | svelte#17921~h2 | internal/client/reactivity/deriveds.js | execute_derived | WITNESS | `var` is outside the subset; use let or const | 3 | 3 | - | - | - | - | - |
| hard | svelte#18326~h2 | internal/client/reactivity/async.js | flatten | WITNESS | `var` is outside the subset; use let or const | 6 | 6 | - | - | - | - | - |

## 2. Mechanism and red tests

**What w9cn's merge actually broke.** w9cn's lowering (`var-scope.mjs`) already hoisted: a read before the
declaration became a `let ... = undefined` at the top of the function, a redeclaration became one binding, and a
loop's `var` read after the loop or by closures became one `let` outside the loop. Every row of its pairs agrees with
`node` (below). The red suite rows came from where it ran. It lowered in the normalisation the lint shares, so the lint
had no `var` left to name:
- the advice fixture lost its `var` finding;
- the converter applied 0 rewrites;
- the escape fixture was accepted.

w9cn2 keeps the one reading and fixes three things.
1. **The lint still names every `var`.** `common.mjs varReading(sf)` records each lowered list and each list left
   `var` (with why). With `--advice`, each lowered `var` is an advisory `var` finding (label conditional, at the
   statement as written) that refuses nothing; the converter reads it. A `var` left as written is refused with the
   rule of JavaScript's that lean does not state.
2. **Start value (rule 1).** A hoisted binding is `= undefined` (and `| undefined`) wherever a read may see it
   unassigned with nothing checking: an early read; a type holding undefined, any or unknown, or no type; a JavaScript
   file the program does not check. w9cn gave a typed binding with no textually early read no start value, which lane
   A reads as an unknown. Example: `if (n > 0) { var label: number | undefined = n * 2 } return label === undefined ?
   -1 : label`, where node gives -1 for n = 0.
3. **What stays refused (rule 3)**, each named in the refusal:
   - a direct `eval` in the function;
   - inside a `with`;
   - the name of a parameter of a function whose parameters hold a default (a second binding, ECMA-262 10.2.11 step 28);
   - the name of the catch binding around it;
   - a pattern or start value in a for-in/of header;
   - a module `var` with no place before what runs.

   A lowering that throws leaves every `var` refused. The lint does not crash.

**The converter (rule 4).** `convert/var.mjs` is unchanged: it rewrites `var` to `let` in place where that is
behaviour-equal and lists the rest. `convert var`'s `after.ts` keeps `lastSeen`'s loop-closure `var` listed, and a
hoisting rewrite would change that text. `next` is now PASS-proved; it was PASS-bounded while `var` was refused.

**The escape fixture.** Brief: "for_desugar_var must be refused ... it declares a var whose reads lie outside its
block". It does not. Its only `var` is `for (var i = 0; i < xs.length; i += 2) acc = acc + xs[i]`: every read is
inside the loop and no closure reads it. node gives the same result as `let` on [], [1], [1,2,3], [5,-1,7,2,9],
[0.5,NaN,2], [-0,3] (`work/js/for_desugar.mjs`). lean already reads its hoisted form (`let i; for (i = 0; ...)`):
lint "inside the subset", translate writes it. Refusing it is the recorded answer (false, the unit stays refused).

So the fixture now holds a `var` lean does not read: the same counter named like a defaulted parameter whose default
closure reads the parameter (node: `total([1,2,3], 10)` is 14; one binding would give 8). The old content is pair
`var_hoisting` forCounter, admitted. The census fixtures (`census-message`, `census-report`) used a plain `var` as a
handy lint refusal and now use the defaulted-parameter form; `census_example_message.mjs` expects the new message.
**This changes a suite fixture the brief named; the lead decides.**

**Checks (each line verbatim from the run, at a4d1b17e24 and the merge 256bbe10b7).**

| check | shared head 473b47d30f | w9cn2 |
|---|---|---|
| escape for_desugar_var, lint | exit 1, `var` (any var) | exit 1: `for_desugar_var.ts:8:3  var  \`var\` is outside the subset here: it shares its name with a parameter of a function whose parameters hold a default, so it is a second binding that starts as the parameter's value; use let or const` |
| escape for_desugar_var, translate | exit 1 | exit 1 (same message) |
| w9cn's tree (c4e8fde535) on the old fixture | lint exit 0, translate exit 0 (the red row) | - |
| advice var_conditional | `var` conditional, exit 1 | `var` conditional, precondition, `[conditional: `, exit 1 |
| convert var | same text; applied 1 listed 1; next:PASS-bounded; wrong next:WITNESS | same text; applied 1 listed 2 (`y` captured by a closure inside a loop; definite-assignment); next:PASS-proved; wrong next:WITNESS |
| convert labels | - | same text; applied 1 listed 3; grade:PASS-proved; wrong grade:WITNESS |
| pair var_hoisting | - | `TOTAL | 17 checks | ALL PASS` |
| pair var_hoisting_break | - | `TOTAL | 10 checks | ALL PASS` (var-hoist: after_block, read_before not proved; var-one-binding: carried_let proved, a false PASS-proved) |
| pair var_scope | - | `TOTAL | 15 checks | ALL PASS` |
| pair var_scope_let | - | `TOTAL | 7 checks | ALL PASS` |
| census_example_message.mjs | - | `census-example-message: all hold` |
| refusal-path-space.mjs | - | `refusal-path-space: a path with a space keeps its refusal rule` |
| census_callees.mjs | - | `census-callees: all hold` |
| opaque-unit.mjs --break | - | exit 1 (`FAIL step signature ...`) |
| opaque-unit.mjs | - | exit 0 |

**w9cn's pairs under node** (TypeScript transpiled, run as JavaScript). No row encoded a `let` reading, so none
changed:
- var_scope:
  - readBefore("a") "ua"/"ua";
  - redeclared(true,"a","b") "b"/"b";
  - loopShared(1) 7/7;
  - afterLoop(["x","","y"]) 1/1;
  - moduleVar(1) 11/11;
  - afterBlock(-2) 2/2;
  - loopLet(1) 4 vs 3, DIFFER: expected not proved, a WITNESS.
- var_scope_let:
  - redeclared(true,"a","b") "b"/"b";
  - redeclaredLet(true,"a","b") "b" vs "a", DIFFER: expected not proved, a WITNESS.

**New pairs under node** (parent / candidate):
- afterBlock(0) -1/-1, afterBlock(3) 6/6;
- readBefore(5) 4/4;
- readBeforeLoop([1,2,3]) 3/3;
- carried([1,-1,0,2]) 5/5;
- carriedLet([1,-1,0,2]) 5/3, a WITNESS;
- loopClosure(1) 6/6;
- loopClosureLet(1) 6/1, a WITNESS;
- forCounter([5,-1,7,2,9]) 21/21.

Each pair's `why` states these values.

**Found, not fixed (not var's):** the translator emits `ext_Any_as_int_Any(x.value)` for a read TypeScript narrows to
`never` (`x === undefined ? 0 : x` right after `let x = undefined`), a Dafny type error. A hand-written `let` hits it
too. The pair's readBefore uses `start ?? -1`.

## 3. Census after (the same 89 units, linted with the svelte project at their commit)

`scripts/census-after.mjs` lints each unit file (packages/svelte/src at the commit, with its tsconfig: strict, checkJs) with `lintFile` on the shared head (`/root/runs/merge-w9aj`, 473b47d30f) and on w9cn2, and keeps each unit's refusing findings (no env, no graded, no advisory). Data: `census-after-base.json`, `census-after-head.json`.

| set | unit shape | units | refused by `var` (shared head 473b47d30f) | refused by `var` (w9cn2) | admitted, shared head | admitted, w9cn2 |
|---|---|---|---|---|---|---|
| dev | block-local only | 68 | 68 | 0 | 0 | 6 |
| dev | after block | 11 | 11 | 0 | 0 | 1 |
| dev | no own var | 5 | 0 | 0 | 5 | 5 |
| dev | read before | 2 | 2 | 0 | 0 | 0 |
| hard | block-local only | 3 | 3 | 0 | 0 | 0 |
| all | | 89 | 84 | 0 | 5 | 12 |

Per unit (w9cn2): admitted, or the first rule that stops it now (its line).

| set | record | file | unit | shape | shared head: rules | w9cn2: admitted / first rule |
|---|---|---|---|---|---|---|
| dev | svelte#17642 | key.js | key | block-local only | var | type-assertion @28 |
| dev | svelte#17642 | key.js | key/block()#0 | block-local only | var | type-assertion @28 |
| dev | svelte#17662 | if.js | if_block | block-local only | var | **admitted** |
| dev | svelte#17662 | if.js | if_block/block()#0 | block-local only | global-read, var | global-read @75 |
| dev | svelte#17662 | hydration.js | skip_nodes | block-local only | var | **admitted** |
| dev | svelte#17662 | index.svelte.js | Async_if_chain/$.async()#3@1 | block-local only | ts-strict, var | ts-strict @22 |
| dev | svelte#17662 | index.svelte.js | Async_if_chain/$.async()#3@2 | block-local only | ts-strict, var | ts-strict @48 |
| dev | svelte#17662 | index.svelte.js | Async_if_chain/$.async()#3@3 | block-local only | ts-strict, var | ts-strict @97 |
| dev | svelte#17662 | index.svelte.js | Async_if_chain/$.async()#3@4 | block-local only | captured-mutable, ts-strict, var | ts-strict @180 |
| dev | svelte#17672 | boundary.js | boundary | block-local only | var | unsupported-operator @63 |
| dev | svelte#17672 | boundary.js | Boundary.constructor | block-local only | var | unsupported-operator @148 |
| dev | svelte#17672 | boundary.js | Boundary.error | block-local only | var | unsupported-operator @456 |
| dev | svelte#17672 | boundary.js | Boundary.error/queue_micro_task()#0 | block-local only | var | **admitted** |
| dev | svelte#17672 | render.js | _mount | block-local only | reference-equality, var | reference-equality @282 |
| dev | svelte#17672 | render.js | _mount/component_root()#0 | block-local only | captured-mutable, reference-equality, var | captured-mutable @197 |
| dev | svelte#17672 | render.js | _mount/component_root()#0/boundary()#2 | block-local only | captured-mutable, var | captured-mutable @197 |
| dev | svelte#17672 | legacy-client.js | Svelte4Component.constructor | block-local only | prototype, var | prototype @96 |
| dev | svelte#17674 | utils.js | exclude_from_object | block-local only | prototype, var | prototype @132 |
| dev | svelte#17719 | boundary.js | Boundary.constructor | block-local only | var | unsupported-operator @140 |
| dev | svelte#17719 | boundary.js | Boundary.error | block-local only | var | unsupported-operator @417 |
| dev | svelte#17719 | boundary.js | Boundary.error/queue_micro_task()#0/this.#run()#0 | block-local only | var | opaque @427 |
| dev | svelte#17719 | boundary.js | Boundary.error/queue_micro_task()#0/this.#run()#0/branch()#0 | block-local only | var | unsupported-operator @437 |
| dev | svelte#17728 | events.js | handle_event_propagation | block-local only | reference-equality, this, var | this @174 |
| dev | svelte#17728 | render.js | _mount | block-local only | reference-equality, var | reference-equality @276 |
| dev | svelte#17728 | render.js | _mount/component_root()#0 | block-local only | captured-mutable, reference-equality, var | captured-mutable @192 |
| dev | svelte#17865 | deriveds.js | async_derived | after block | promise, promise-pending, reference-equality, var | promise-pending @137 |
| dev | svelte#17865 | deriveds.js | async_derived/async_effect()#0 | after block | captured-mutable, reference-equality, var | captured-mutable @131 |
| dev | svelte#17885 | this.js | bind_this | block-local only | reference-equality, var | definite-assignment @32 |
| dev | svelte#17885 | this.js | bind_this/effect()#0 | block-local only | reference-equality, var | definite-assignment @32 |
| dev | svelte#17885 | effects.js | destroy_effect | block-local only | var | reference-equality @512 |
| dev | svelte#17885 | props.js | prop | block-local only | definite-assignment, prototype, var | prototype @305 |
| dev | svelte#17921 | deriveds.js | derived | block-local only | var | types @69 |
| dev | svelte#17921 | deriveds.js | execute_derived | block-local only | var | reference-key @325 |
| dev | svelte#18037 | batch.js | fork | block-local only | var | promise @1151 |
| dev | svelte#18037 | deriveds.js | update_derived | block-local only | var | type-assertion @387 |
| dev | svelte#18037 | sources.js | internal_set | block-local only | var | type-assertion @195 |
| dev | svelte#18205 | svelte-head.js | head | block-local only | var | definite-assignment @53 |
| dev | svelte#18205 | svelte-head.js | head/block()#0 | block-local only | var | unsupported-operator @54 |
| dev | svelte#18205 | svelte-head.js | head/block()#0/branch()#0 | no own var | admitted | **admitted** |
| dev | svelte#18205 | batch.js | fork | block-local only | var | promise @1342 |
| dev | svelte#18205 | deriveds.js | async_derived | after block | promise, promise-pending, var | promise-pending @146 |
| dev | svelte#18205 | deriveds.js | async_derived/async_effect()#0 | after block | captured-mutable, promise-pending, var | captured-mutable @140 |
| dev | svelte#18326 | async.js | flatten | block-local only | async-callback, var | async-callback @67 |
| dev | svelte#18326 | effects.js | destroy_effect | block-local only | var | reference-equality @511 |
| dev | svelte#18336 | url-search-params.js | SvelteURLSearchParams.set | block-local only | var | **admitted** |
| dev | svelte#18336 | url-search-params.js | SvelteURLSearchParams.set/previous.some()#0 | no own var | admitted | **admitted** |
| dev | svelte#18618 | attributes.js | set_attributes | block-local only | prototype, this, var | prototype @297 |
| dev | svelte#18881 | await.js | await_block | read before | reference-equality, var | reference-equality @107 |
| dev | svelte#18881 | await.js | await_block/block()#0 | block-local only | captured-mutable, reference-equality, var | captured-mutable @84 |
| dev | svelte#18881 | branches.js | BranchManager.ensure | block-local only | reference-equality, var | reference-equality @197 |
| dev | svelte#18881 | branches.js | BranchManager.ensure/branch()#0@1 | no own var | admitted | **admitted** |
| dev | svelte#18881 | each.js | destroy_effects | block-local only | reference-equality, var | reference-equality @171 |
| dev | svelte#18881 | each.js | each | read before | unsupported-operator, var | unsupported-operator @261 |
| dev | svelte#18881 | each.js | each/block()#0 | block-local only | captured-mutable, global-read, var | captured-mutable @310 |
| dev | svelte#18881 | operations.js | should_defer_append | block-local only | var | **admitted** |
| dev | svelte#18881 | async.js | flatten | block-local only | async-callback, var | async-callback @67 |
| dev | svelte#18881 | async.js | capture | after block | var | reference-key @136 |
| dev | svelte#18881 | async.js | resume_batch | block-local only | var | reference-key @189 |
| dev | svelte#18881 | async.js | resume_batch/signals.some()#0 | no own var | admitted | **admitted** |
| dev | svelte#18881 | async.js | run | block-local only | var | untyped-js @358 |
| dev | svelte#18881 | batch.js | read_batch_local_value | block-local only | var | reference-key @103 |
| dev | svelte#18881 | batch.js | own_value | block-local only | var | **admitted** |
| dev | svelte#18881 | batch.js | has_pending_batches | block-local only | reference-equality, var | reference-equality @144 |
| dev | svelte#18881 | batch.js | Batch.constructor | block-local only | var | reference-key @385 |
| dev | svelte#18881 | batch.js | Batch.enqueue | block-local only | var | operator-value-context @408 |
| dev | svelte#18881 | batch.js | Batch.unskip_effect | after block | var | opaque @439 |
| dev | svelte#18881 | batch.js | Batch.mark | block-local only | var | opaque @801 |
| dev | svelte#18881 | batch.js | Batch.overtake | block-local only | var | reference-key @1055 |
| dev | svelte#18881 | batch.js | Batch.overtake/[...this.current].every()#0 | no own var | admitted | **admitted** |
| dev | svelte#18881 | batch.js | Batch.rerun | block-local only | var | reference-key @1093 |
| dev | svelte#18881 | batch.js | eager | block-local only | var | types @1583 |
| dev | svelte#18881 | deriveds.js | async_derived | after block | promise, promise-pending, reference-equality, var | promise-pending @160 |
| dev | svelte#18881 | deriveds.js | async_derived/async_effect()#0 | after block | captured-mutable, promise-pending, reference-equality, var | captured-mutable @154 |
| dev | svelte#18881 | deriveds.js | update_derived | block-local only | var | type-assertion @426 |
| dev | svelte#18881 | effects.js | create_effect | block-local only | reference-equality, var | reference-equality @160 |
| dev | svelte#18881 | effects.js | block | block-local only | var | reference-equality @425 |
| dev | svelte#18881 | sources.js | source | block-local only | var | types @74 |
| dev | svelte#18881 | sources.js | internal_set | block-local only | var | type-assertion @233 |
| dev | svelte#18881 | sources.js | invalidate | block-local only | var | reference-equality @364 |
| dev | svelte#18881 | sources.js | mark_reactions | block-local only | reference-equality, var | reference-equality @406 |
| dev | svelte#18881 | runtime.js | is_dirty | block-local only | var | reference-key @170 |
| dev | svelte#18881 | runtime.js | schedule_possible_effect_self_invalidation | block-local only | reference-equality, var | reference-equality @229 |
| dev | svelte#18881 | runtime.js | update_dependencies | block-local only | var | opaque @347 |
| dev | svelte#18881 | runtime.js | keep_dependencies | after block | var | **admitted** |
| dev | svelte#18881 | runtime.js | update_effect | after block | var | reference-equality @491 |
| dev | svelte#18881 | runtime.js | get | after block | reference-equality, var | reference-equality @629 |
| hard | svelte#17728~h2 | events.js | handle_event_propagation | block-local only | reference-equality, this, var | this @174 |
| hard | svelte#17921~h2 | deriveds.js | execute_derived | block-local only | var | reference-key @325 |
| hard | svelte#18326~h2 | async.js | flatten | block-local only | async-callback, var | async-callback @67 |

## 4. Measurements

**The hard id.** svelte#17728~h2 (the brief's "n8n#41728~h2" is not in the hard set) through `one.py` (`work/scripts/one.py`, a copy of w9cn's with the checkout under w9cn2/work):

| tree | verdict | laneB | seconds | user CPU (time -v) |
|---|---|---|---|---|
| shared head 5ece7aca1e (`/root/runs/merge-w9aj`) | WITNESS | WITNESS | 33.9 | 35.46 s |
| w9cn2 256bbe10b7 | WITNESS | WITNESS | 33.3 | 39.03 s |

No change, as the census predicts. Its truth unit `handle_event_propagation` was refused by `var`, `this` and
reference-equality; with `var` read it stops on `this` (line 174).

**Whole suite** (`JOBS=6 node tests/run.mjs` on 256bbe10b7, 4142 s): `| TOTAL | 6524 checks | 18 FAILED |`. None is
this lane's.

| failing rows | how many | why it is not w9cn2's |
|---|---|---|
| search_boundary ×2, cex_record_field ×2, cex_string_literal ×2, conditional_expressions, opaque_copied_argument, opaque_for_in, opaque_read_after_call | 10 | the lead's baseline (predates today) |
| bench_drops ×2 (warn ASK, report ASK), lib_axios (own WITNESS), new_unit_test_imports (gauge new:proposed-test) | 4 | w9co's platform-globals flips (ef6fe8237d, bisected by the lead; lane w9co2 owns them) |
| runtime search-inputs | 1 | `tests/search-inputs.mjs` exits 1 on the shared head with the same assertion (`search_boundary: check.mjs WITNESS ...`) |
| runtime w1h-breaks | 1 | `tests/w1h-new-units.mjs --break` on the shared head: `3 run(s) wrong`, the same new_unit_fault rows |
| repo pr intake | 1 | `tests/fixtures/pr-intake/test.mjs` exits 1 on the shared head at the same line (test.mjs:169:69) |
| differential pattern_defaults | 1 | `tests/cases/pattern_defaults.ts` holds no `var`; its translation (`--core --exact-numbers --fn limitOf`) is byte-identical on both trees; the row's Dafny run aborted under load |

Every var row of the suite is PASS: `escape for_desugar_var` (lint refuses: `refused: var`; translate refuses),
`advice var_conditional` (`conditional`), `convert var` (same text; `1 applied, 2 listed; 1 PASS-proved`; `next
WITNESS at input 0`), `convert labels`, `census report` (`var: 2 = 2`), and the pairs `var_hoisting`,
`var_hoisting_break`, `var_scope` and `var_scope_let` (every row PASS).

**Quick set** (`bash /root/runs/quick-branch.sh w9cn2 /root/lanes/w9cn2-var-hoisting/tree 256bbe10b7`, 27.6 min wall):

```
quick-w9cn2-256bbe10b7-1 exit 0: 256bbe10b7 M rendered 19 of 20 (95.0 %), record 17 of 20, completed 20 of 20, wall 27.6 min
Raw: quick-w9cn2-256bbe10b7-1 completed 20, record 17, rendered 19; quick-c8eb6a1eef-lead-1 completed 17, record 17, rendered 19. Outcome differs on the intersection: none.
MOVE: outcomes equal on the intersection, M precision 0.6333 vs base 0.6333, comment sets differ (9 neither)
```

Per-side CPU over the 20 instances both runs hold (`cpu_s` of each lean record): base 2067.6 s, w9cn2 2081.5 s
(+0.7 %). The quick set holds no `var` refusal, so no outcome was expected to move.

## 5. Before / after

| what | before (shared head 473b47d30f / 5ece7aca1e) | after (w9cn2 256bbe10b7) |
|---|---|---|
| census: units refused by `var` (89: dev 86, hard 3) | 84 (5 have no own `var`) | 0 |
| census: units fully admitted | 5 | 12 (+7: 6 block-local, 1 after-block: svelte#17662 if_block, skip_nodes; #17672 Boundary.error/queue_micro_task()#0; #18336 SvelteURLSearchParams.set; #18881 should_defer_append, own_value, keep_dependencies) |
| census: what stops the other 77 | `var` | the next rule `var` hid: reference-equality 15, reference-key 9, unsupported-operator 8, captured-mutable 8, type-assertion 6, … (§3) |
| hard svelte#17728~h2 (`one.py`) | WITNESS | WITNESS |
| hard 17921~h2, 18326~h2 (census) | refused:var | reference-key @325, async-callback @67 |
| easy set | 0 `var` refusals | 0 |
| suite var rows (escape, advice, convert var) | green on the reverted head; red with w9cn | green |
| convert var `next` | PASS-bounded | PASS-proved |
| quick set | base | MOVE (precision 0.6333 = 0.6333) |
