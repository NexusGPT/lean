# The reach search climbs the gates the world decides (lane w9bm-world-decided)

## The gap

Five planted bugs of the hard set (lane w9o's cause table, `lane/w9o-hard36-cause.md`, class "world-decided") change
behaviour only behind a gate whose outcome is fixed by what lane B's world answers, and the reach search
(`exec/search.mjs searchInputs`, design/w9i-reach.md) changed only the unit's input leaves. Read again at 9168ebf6b2
with lane B alone (`exec/run.mjs runPair`, n 30, seed 1), the five fall into four causes, none of them the
"the search never draws the literal" of w9ac:

| id | the gate | why no draw and no search move took it |
|---|---|---|
| cline#14303~h1 | `!Bun.which("upx")` | none left: WITNESS at 9168ebf6b2 already (the bridge fake and the world stubs merged since w9o) |
| typescript-go#3834~h3 | `exe.path !== this.exe?.path` | (a) the calls before it (`getConfiguration()`, its `.get`, `.inspect()`) are answered from the untyped menu, so most draws throw before the gate; (b) where it runs, a path the unit computes is compared with a field of its receiver, two values drawn apart |
| n8n#42117~h3 | `existing.get(folder.sourceFolderId)`, then `match.projectId !== context.projectId`, `match.parentFolderId !== targetParentFolderId` | (b) a Map built from the rows the world answered (their ids `null` or handles) looked up by an input id, then two more equalities between a world answer and an input |
| svelte#17728~h2 | `current_target === handler_element` | (c) `handle_event_propagation` is an event listener: a free function reading `this`; lane B called it with `this` undefined and its first line threw on every input. Past it, (d) the planted line is `Object.defineProperty(event, ...)` on a handle, which fell on the proxy's hidden target, unrecorded |
| svelte#18326~h2 | `(parent.f & DESTROYED) !== 0` in `finish` | (e) `flatten` throws earlier, in `increment_pending`: `active_effect` and `current_batch` are exported `let`s of other real modules, `null` at load and set by their setters while components run; lane B read the load value. Past it, (f) the flag test on a world value |

## The mechanisms (one per cause, each behind `LEAN_BREAK=<name>`)

1. **Meet** (`w9bm-meet`; `search.mjs meetTable, meetMarks, meetPairOf, meetValues, worldMeetChanges`, `run.mjs
   keepMeets`, `fake.mjs edited`). Every `===`, `!==`, `==`, `!=` and every one-argument `.get`, `.has`, `.includes`,
   `.indexOf` inside a top-level function a changed line falls in is probed (`state.ml` holds the left value or the
   lookup's receiver, `state.m` records the right value or the argument; both come back unchanged, each evaluated once
   in its order). While the search runs, a probe records the pairs that did not meet: two primitives, a handle of the
   world (by its own path) against a primitive, a lookup's argument against the collection's first primitive keys,
   or a key the world answered as a handle (by its path) against the argument. The search's changes of that recipe
   then list first (`MEET_TIER`) the leaf changes that meet a pair: an input leaf that holds one side takes the other
   when its declared type admits it (`changesOf` `meets`); after them, a world leaf: a primitive inside a typed answer
   (a typed row, a receiver's field: `run.mjs worldLeavesOf`) takes a value of its own type only, an answer of the
   untyped menu (fake.mjs `answer`, recorded in `env.untyped`) any primitive, a lookup's key also the argument. A
   world change `{ at: ['world', path, ...keys], op: 'world', value }` is applied where fake.mjs makes that answer
   (`typed`, `answer`, and on a value the load already made), the same on both sides. A drawn input whose run recorded
   a pair goes first among the frontier's; a meet change is never held back as an inert leaf's.
2. **Unblock** (`w9bm-unblock`; `search.mjs unblockChanges`, searchInputs `further`, `run.mjs keepBlock`). A run that
   threw stopped at an answer of the untyped menu (a member read as null and called) or at a seeded fault. Its changes
   list first the answers it consumed that are no handle, latest first, set to a handle, and a fault taken back
   (`op: 'world-kind'`, the world search's menu, applied through `env.worldSet`), at most three per run. A run such a
   change takes further (it consumed more of the world, or no longer threw) is pushed and climbed though it reached
   no target yet; the reach search's bounds are unchanged.
3. **Free this** (`w9bm-free-this`; `spec.mjs readsOwnThis`, `run.mjs pickUnit`). A free function (a declaration or a
   function expression, never an arrow) whose own body reads an undeclared `this`, outside every nested function and
   class, is a handler the platform calls with a receiver; lane B calls it on a handle of the world (`this`), as it
   calls a class method on one, so its reads are the world's answers.
4. **Define on a handle** (`w9bm-define-on-handle`; `fake.mjs`, the `defineProperty` trap). `Object.defineProperty` on
   a handle is a write the world sees: a `define` request on the trace (its value rendered, or `accessor`), and the
   property is the handle's own from then on (a read returns it, an accessor's getter runs on the handle) until
   deleted.
5. **Module state** (`w9bm-module-state`; `run.mjs stateCellsOf` and the sandbox load). An imported real module's state
   cell, an exported top-level `let` or `var` that starts absent (no initialiser, `null`, `undefined`, `void 0`) and
   that a function of its module assigns, holds at a call what the program set before it. Read at run time while the
   program has set none, the cell is a world answer (`state:<file>.<name>`, the untyped menu, so the unblock changes
   may make it a handle); a write is its value from then on; while modules load it is what its module made. The
   pair's own two files keep their state (lane B reads it after the call, `__lean_state`).
6. **Absorb** (`w9bm-absorb`; `meetTable` 'absorb', `absorbPairOf`, `run.mjs siteState.mz`). In a comparison with `0`
   whose other side is `x & y` or `x * y`, an operand at 0 decides it: each operand is probed (`state.mz`) and one
   the draws made nonzero (a handle at its path, a nonzero number) is met with 0 through the meet changes.

Every change is a recipe step: a witness's record names it (`world <path> = <value>`, `world <path> := fake`), and a
replay on fresh environments rebuilds it, so a divergence counts only after the same two observations (w3c).

## Soundness

Both sides of a pair always get the same world: a change sets an answer, never a side. The values are ones the world
model already gives at that place: an untyped answer one of the menu's (a handle) or, met, the primitive the other side
of a gate held in that very run; a primitive inside a typed answer only one of its own type; an input leaf only what its
declared type admits. The receiver of a free function and a module's state cell are handles or menu answers, the same
model a class method's receiver and an untyped read already have. The parent check (parent against parent) stays the
guard that no move makes a difference of its own.

## Measured

Lean alone (check.mjs, the five ids, parent the PR head, candidate the planted mutant, n 30, seed 1): see
`lane/w9bm-world-decided-result.md`. Under lane B alone each id needs: typescript-go#3834~h3 unblock and a world meet;
n8n#42117~h3 three world meets (a row's id, its project's id, its parent); svelte#17728~h2 free-this and the define
trap; svelte#18326~h2 module state, unblock (the effect's boundary and the batch made handles), and absorb
(`active_effect.f` met at 0); each broken alone, its id is PASS-bounded again.

## Pairs (generic code)

`world_meet_lookup` (a Map of the world's rows looked up by an input id, then an owner compared),
`world_meet_field` (a computed path compared with a receiver's typed field), `world_unblock` (a gate behind six
untyped reads), `world_free_this` (a listener reading `this`), `world_define_handle` (a getter defined on a handed
socket), `world_module_state` (a scope cell of an imported module), `world_flag_zero` (a busy-bit test behind untyped
reads). Each PASS-bounded on 9168ebf6b2 and under its break, WITNESS with the mechanism (`tests/w9bm-world-decided.mjs`
part 7; `world_flag_zero` breaks absorb and unblock together, each alone reaches it).
