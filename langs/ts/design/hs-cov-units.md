# Every changed text of a code file belongs to a unit lean decides (lane hs-cov-units)

The checker's undecided files whose changed text lean gives to no decided unit: on the lead's 38 (stored run
lead-loop38-6c48b2ac8a-w9g46) `proof/unlisted` 16, `proof/edits-outside-units` 17, `proof/removed-unit` 6, and one
each of `module-level`, `not-callable`, `lean-class`. `proof/unlisted` is the checker's last line (outcomes.py
lean_reason): a row whose words no LEAN_REASON pattern names, mostly `(types)` rows.

## Rule C: a callback of a module-level call present on one side only is the module unit's

### The gap

lean lists a function written as an argument of a call as a unit of its own (common.mjs callbackUnits:
`jest.mock('x')#1`, `app.use()#0`, `z.number().refine()#0`). When the call is at module level, the module's evaluation
makes the call and hands the callback on; the callback runs only through that call. A callback present on one side only
has no comparison of its own: removed, its row is `removed` ("lean compares no removed unit"); added in a file both
sides hold, it is a NEW unit lane B cannot call (`unit jest.mock('react-noop-renderer')#1 not callable`), and its row
leaves the file undecided while the file's `(module)` row, which holds the call's own edits, is decided (react#35945
`scripts/jest/setupTests.persistent.js`, `setupTests.xplat.js`: the removed `jest.mock(...)` callback, module WITNESS;
`setupHostConfigs.js`: the added one, not callable). On the 447 (lead-447-968f, hs-load-rest's census): 6 files hold a
removed callback of a module-level call (4 with no other undecided piece, the module row WITNESS), 30 files a NEW one
"not callable" (10 with no other).

### The rule

`moduleCallUnits` (pr.mjs, phase `module-calls`, after `removed`): in a file both sides hold, with a module unit row of
this run, a callback unit with no enclosing function, class member, field or static block (`scope` null), present on
one side only, is `covered-by: (module)` when the module-level calls of its callee (the call expression's text) are
more on its side than on the other: the module unit's two evaluations then differ by a call the callback is handed to.
A removed row keeps coverage `removed`; an added one runs no task and inherits the module unit's verdict when that row
is done (commitNested), as any nested unit's row does.

**Proof obligation.** None of its own: the claim is the module unit's row (WITNESS, PASS, ASK, budget stop), whose
evaluations make the call on one side only. The file's decision already waits on that row (it holds the call's own
edits), so no file decided before is undecided now.

**Where it does not hold, lean says so** (pair `module_call_units`): `swap.ts` hands a new arrow to a call both sides
make (`on('b', triple)` -> `on('b', (x) => x * 4)`): the counts are equal, the module's comparison sees a function
handed on both sides, so the added callback keeps its own row. LEAN_BREAK=hs-module-call-units: every such row is its
own, as before. Driver `node tests/hs-cov-units.mjs`.

## Rule R': a removed unit compared through its callers in other files of the change

### The gap

Rule R (design/hs-load-rest.md) covers a removed unit by the units of its own file that called it, and keeps it
removed as soon as another file names it. A member called through an instance from another file, or an exported
function imported and called elsewhere, is removed together with every call of it when the change rewrites its callers
in their own files: n8n#42224 removes `findAgentIdsInProjects` from `AgentSkillUsage`, `AgentSkillRepository` and
`FakeSkillUsage` (three files, `proof/removed-unit`), and no file of the head names it.

### The rule

`otherHolders` (pr.mjs removedThroughCallers): for a removed unit other files may name (a member, an exported or a
script's function), when no file of the head names it (`git grep -w` at the head, every file but its own), each file of
the parent that names it must be a changed file of this run (both sides held, a JavaScript or TypeScript file), and each
of its references must lie in one of its top-level units; those units join the holders, and the fixpoint of rule R
applies (each holder has a row of this run, or is a removed row so compared). An import specifier binds the name and
is no reference; a re-export (`export { f } from`) hands it to files no row reads, so it keeps the row removed. The row
is `covered-by: <file>::<unit>, ...` (a holder of its own file keeps the bare unit name).

**Proof obligation.** Rule R's: the claim is the holders' rows, whose parent sides run the removed code where the parent
reached it. The search over-approximates (every word equal to it in any file), so it can only keep a row removed.

**Where it does not hold, lean says so** (pair `removed_other_files`): `Store.legacy` (called from the changed
report.ts `count`) and `helper` (imported and called from the changed index.ts `run`) are covered; `old`, re-exported
by barrel.ts, stays removed. LEAN_BREAK=hs-removed-other-files: as before.
