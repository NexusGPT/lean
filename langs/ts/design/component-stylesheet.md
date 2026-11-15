# A component's style edit, decided by the stylesheets its compiler emits (lane p-components, 15 Nov 2026)

## What was missing

A changed line of a `.vue` or `.svelte` style block emits no JavaScript, so lean routed it `unassigned:component
style` (ASK; design/components.md) and the checker made it `proof/component-style`: no decision. Counted on the
scored 447 (rs-a-full even, rs-b-full odd; /root/lanes/p-components/final.md section 1): 16 component files hold
`component-style` as their last open piece (3 even, 13 odd), 4 more beside a `(types)` unlisted piece.

## The rule

What must stay true of a style edit is the stylesheet the page applies: every rule (its at-rule context, its selector,
its declarations in order). It is checked by compiling the style blocks of both sides with the repository's own
compiler and comparing the two compiled stylesheets rule by rule (components.mjs `componentStyles`, `cssRules`,
`compareStyles`; ci/ledger.mjs `styleRoute`):

- Vue: each `<style>` block through `compileStyle` (compiler-sfc of the install, as the build's), a scoped block keyed
  by one fixed id on both sides, a `module` block's class names as written (the build's hash is a function of the
  names). A `lang` block runs through its preprocessor, resolved as Vite resolves it: from the component's folder, else
  from the build tool's own package (`BUILD_TOOLS`). A sass load is read from the side (`read`): relative to the loading
  file, else a bare load as a package an install holds (a workspace package's link leads to the repository's own folder,
  read from the side).
- Svelte: the client compile's external CSS (`css: 'external'`), the scope hash fixed.
- A changed line that holds only a CSS comment (or blank) is inert `comment` / `whitespace` (no-executable-change).
- The same rules in the same order (comments, whitespace, at-rule prelude spacing aside): **PASS-proved**, "the page is
  styled the same".
- Else a **WITNESS** on the ledger row: the reason names what the stylesheet gains, loses or changes (`.panel {
  overflow-x: auto -> hidden }`, `.x added { ... }`, `.y removed`, `rule order`) and states that every other rule is
  the same. The row stays a ledger row (`(edits from ...)`): the checker reads it as a `changed` piece
  (outcomes.py lean_pieces) and no finding or comment is made of it (instruments_lean is_ledger, record.py), so a
  restyled page never becomes a review comment.
- A side with no stylesheet (an added or deleted component), a `src=` style, a preprocessor that does not resolve, or a
  compile the compiler rejects (a load it cannot find) keeps `component style` (ASK), the row's `why` naming the cause.

## Limits

- The decision is per file: each style edit group of a file states the file's whole stylesheet difference (a group that
  changes nothing itself but sits beside a changing one is a WITNESS too, unless its lines are comments).
- A bare sass load that a build alias maps (Vite `resolve.alias`, JavaScript config, never evaluated) is read through
  the project's tsconfig `paths` instead (below); where the two disagree, the stylesheet compiled is the one the type
  checker's module map names.
- Selector matching is not read: a changed rule whose selector matches no element is still a WITNESS (the stylesheet
  differs; whether the page shows it is not claimed).
- Cascade order is compared as written: two rules swapped is `rule order`, never "the same".

## By hand (scripts/ledger-one.mjs on a scratch repository of n8n, the install linked as lean_installed links it)

Five n8n pull requests holding the 16 files (41815, 41845 odd; 41860, 42232 even; 42349 odd, style + unlisted): 40
style rows. Before: 40 ASK. After: 30 WITNESS, 10 ASK (2 added files, 8 a sass load an alias maps). Of the 16 files
whose last open piece is `component-style`, 12 have every style row decided.

## The paths load (component-stylesheet-paths, second commit)

A bare load the install holds no file for (n8n `@use '@n8n/design-system/css/mixins/mixins'`: the package's exports
name `./dist/css/*`, a built folder no side holds) is read through the project's own module map: the `paths` of the
nearest tsconfig.json above the loading file, its `extends` chain followed (a relative base on the side, a package base
through the install's link), each target tried as sass tries a file. A workspace package's link is followed by its text
(its folder in the install holds no file, and may not exist). By hand: the 4 files the first commit left ASK on a
compile failure are decided (AgentModal, WorkflowToolConfigContent, PromotionsSettingsView,
AgentSessionTimelineHeader; InboxView's base config comes through `extends` of a workspace package): 40 style rows,
38 WITNESS, 2 ASK (the two added files); all 16 files whose last open piece is component-style have every style row
decided. `LEAN_BREAK=component-stylesheet-paths` (pair sfc_vue_scss_paths: `@use '@theme/gap'` through `paths`).

## Switch and test

`LEAN_BREAK=component-stylesheet` (tests/break.mjs): no style is compiled, every style line `component style` ASK.
`tests/component-stylesheet.mjs` (LEAN_COMPONENT_MODULES naming a folder with vue, svelte and sass): four comparison
checks and five pairs (sfc_vue_style, sfc_vue_style_same, sfc_vue_scss_use, sfc_svelte_style, sfc_vue_less_missing),
each on a worktree and on commits only: 36 checks pass; `--break`: 12 fail. With sfc_vue_scss_paths: 40 pass;
`--break`: 14 fail; `--break component-stylesheet-paths`: 2 fail.
