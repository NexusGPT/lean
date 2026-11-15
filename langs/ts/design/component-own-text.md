# component-own-text: a component's types unit is read by its own hunks, compiled

**What was missing.** pr.mjs gave a component (`.vue`, `.svelte`: read as the module its compiler emits) no own text for
the units the ledger alone makes (`reverts = e.component ? {}`: the ledger's hunks are the component's own lines, the
typed reading's sides are the emitted modules). So a component's `(types)` unit had no reading of its own, and whenever
any other unit of the component changed (the file's emit differs) the row was `ASK: the emitted JavaScript differs in
<file>.vue.ts`, whatever the types edit was.

**Count** (rs-a-full + rs-b-full, files whose only open piece is `proof/unlisted`: 37): 12 are a `.vue` `(types)` row
"the emitted JavaScript differs" (n8n#42094 x3, #42644, #41845 x4, #42091 x2, #42505 x2). By hand 3 of the 4 read flip.

**Rule.** pr.mjs `componentReverts`: for each pseudo-unit of a component, its own hunks put back on the component's
own text (ci/ledger.mjs `ownHunksText`, on the ledger's sources), that text compiled by the repository's compiler on
the head's side (components.mjs `compileComponent`, a reader of the head commit as the ledger's own compile uses), and
the emitted module is the unit's text for the typed reading, as any file's own text is. The typed reading then decides
as it does everywhere: byte-equal emit with the unit put back = PASS-typed, else ASK.

**Honest by construction.** An edit the compiler turns into code (a member of the interface `defineProps<T>()` reads:
Vue emits it as a runtime prop) makes the reverted compile differ: the unit stays ASK (pair control `Card.vue`, and
n8n#42094 `DomainAccessApproval.vue` by hand).

**Limits.** A text that does not compile gives no reading (the row stays ASK). The compile reads other files from the
head commit (a Vue script's imported types); the compiler is the one the side's install resolves, as the ledger's.

**Switch.** `LEAN_BREAK=component-own-text`. Test: `LEAN_COMPONENT_MODULES=<folder with vue> node tests/component-own-text.mjs`
(pair `tests/pairs/component_own_text`, worktree and commits-only forms) 4 checks pass; `--break` 2 red. tests/hs-components.mjs green.

**By hand** (pr.mjs `--units`, the commits-only repository, vue 3.5.26 linked at its root; before = `LEAN_BREAK=component-own-text`):
- n8n#42094 `InstanceAiThreadsView.vue (types)` ASK -> PASS-typed (a type-only import narrowed)
- n8n#42094 `InstanceAiThreadList.vue (types)` ASK -> PASS-typed
- n8n#42094 `DomainAccessApproval.vue (types)` ASK -> ASK (interface members defineProps reads: runtime props)
- n8n#42644 `SkillsTable.vue (types)` ASK -> PASS-typed
