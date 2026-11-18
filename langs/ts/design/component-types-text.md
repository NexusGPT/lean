# A component's types unit read by its own text (lane p-components, 15 Nov 2026)

## What was missing

A component's sides in the typed reading are its emitted modules, while the ledger's hunks are the component's own
lines, so pr.mjs gave a component no own text for its pseudo-units (`reverts = {}`): the types unit was read as the
whole emit, and any component whose render or script also changed was `(types)` ASK "the emitted JavaScript differs in
<file>.vue.ts". The checker has no key for that sentence: `proof/unlisted`. Counted on the scored 447 (final.md
section 1): 13 component files hold a `(types)` unlisted piece as their last open piece (5 even, 8 odd), 4 more beside
a component-style piece. Their behaviour edits are already read by their units (WITNESS rows on `default.setup` and
`(module)`); what was left undecided is the type-only edit (an `import type`, a type alias the compiler hoists).

## The rule

The types unit of a component is read as a TypeScript file's types unit is (design/hs-edits-outside.md): the head with
the unit's own change put back, against the head. Its own change is read off the emitted diff:

- ci/ledger.mjs (emittedTargets, after routing): each hunk of git's diff of the two emitted modules is classed `code`
  (a side's change lies in a unit, or the module's evaluation runs it), `comment` (no side holds a token), or `types`
  (a side's change the emitted diff routes to the types unit, or one an edit routed to the types unit by its own
  emitted spans meets, and holding a token). Kept as `file.componentHunks`.
- pr.mjs componentTypesText: the types unit's text is the head's emitted module with every `types` hunk put back to
  the parent's lines (a `comment` hunk stays the head's: it is no unit's, and the emit keeps comments). typed.mjs reads
  it as any `reverts` text: PASS-typed "this unit's own change is erased by the compiler" exactly when that text emits
  the head's JavaScript in every file the reading reaches; else ASK as before.
- A hunk that mixes a type with code (an `import type` turned into a value import) is put back whole: the emit then
  differs and the row stays ASK. Nothing is ever called erased that the reading did not compare.

## Limits

- Only the types unit: a component's module and deferred units still have no own text.
- The by-hand measure compares the two emits file-alone (ts.transpileModule); the bench's typed reading reads the
  project, which also sees a const enum or decorator metadata a type feeds.

## By hand (scripts/types-one.mjs on the scratch n8n repository)

The 13 files whose last open piece is `(types)` unlisted, in seven n8n pull requests: 10 erased (PASS-typed), 3 not
(PromotionFieldChanges and PromotionWorkflowDiff: a type import became a value import; SettingsSkillsView). The 4
files with style + unlisted: all 4 erased (and their style rows decided by component-stylesheet).

Through pr.mjs (scripts/pr-arm.sh on the scratch n8n repository, n8n#42091, `--units` the two files' `(types)`): switch
on, both PASS-typed "this unit's own change is erased by the compiler"; switch off, both ASK "the emitted JavaScript
differs in ...vue.ts" (the stored record's reading).

## Switch and test

`LEAN_BREAK=component-types-text`: no hunk classes, no own text, the whole emit read (ASK). `tests/component-types-text.mjs`
(pair sfc_vue_types_text: a template edit beside an `import type` and a hoisted type alias; worktree and commits only):
6 checks pass; red before the change and under `--break` (2 fail: the `(types)` row is ASK).

## Removed (lane m-reach, 18 Nov)

pr.mjs componentTypesText had no caller since the lead's merge of 15 Nov (the component's pseudo-units are read by
componentReverts, design/component-own-text.md; an independent review found this reading unsound), and ci/ledger.mjs
still computed `file.componentHunks` for it alone. Both and the switch `component-types-text` are removed; the note stays
as the record of the rule. tests/component-types-text.mjs still runs its pair; its `--break` mode has no switch left.
