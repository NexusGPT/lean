# own-text-head: a pseudo-unit whose own change the head does not hold is erased

**What was missing.** A `(types)` unit (or `(module)`, `(deferred)`: a unit the ledger alone makes) is read by the typed
reading with its own text put back (pr.mjs `ownTypesText` / ci/ledger.mjs `ownHunksText`): the head with that unit's
change undone, emitted against the head. When every edit of the unit lies on the parent side in text the compiler
drops (a JSDoc block above a declaration the pull request removes: the JSDoc is the types unit's, the declaration the
module's or a removed unit's), the text put back is the head itself. typed.mjs `unitTexts` drops a text equal to the
head (it is no reading), so `units['(types)']` is never written and the row fell through to
`ASK: the emitted JavaScript differs in <file>`, which is the other units' change, not this one's.

**Count** (rs-a-full + rs-b-full, files whose only open piece is `proof/unlisted`: 37): 19 are a `(types)` row saying
"the emitted JavaScript differs"; of those the shape here holds at least sveltejs/svelte#17674 `runtime.js` (a removed
JSDoc'd function) and mrdoob/three.js#34585 `src/constants.js` (a removed JSDoc'd `export const`), both read by hand.
The 12 `.vue` rows are another shape (a component's types unit gets no own text at all: pr.mjs `reverts = e.component ? {}`),
the 4 react Flow rows another (`opaque type` -> `type`). Not measured: the whole set (the lead's batch pass).

**Rule.** pr.mjs `noteOwnTextHead`: a pseudo-unit whose own text equals the head's text is noted; its row, when the
typed reading has no reading of it and the file's emit is not equal, is `PASS-typed` with the reason "this unit's own
change is erased: every edit of it is text the compiler drops on the parent side ...". Sound: the head holds none of the
unit's change, so nothing the head emits can carry it; whatever differs is the other units' and stays on their rows.

**Limits.** Only an exact equal text: a head-side JSDoc block (blanked by `ownTypesText`, so not equal) is read by the
typed reading as before. A types unit with no own text (a component) is untouched.

**Switch.** `LEAN_BREAK=own-text-head`: nothing is noted, the row is ASK as before. Test: `node tests/own-text-head.mjs`
(pair `tests/pairs/own_text_head`: a JSDoc'd const and a JSDoc'd function removed) passes; `--break` fails 2 of 3.

**By hand** (pr.mjs `--units`, base..head, `LEAN_BREAK=own-text-head` before): svelte#17674 `runtime.js (types)` ASK ->
PASS-typed; three.js#34585 `src/constants.js (types)` ASK -> PASS-typed; three.js#34585 `src/nodes/pmrem/PMREMNode.js
(types)` PASS-typed -> PASS-typed (control: its own text is read by the typed reading as before).
