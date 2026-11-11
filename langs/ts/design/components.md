# Files a compiler of the repository turns into a JavaScript module (2026-11-10, lane hs-components)

Defect. A single-file component (`.vue`, `.svelte`) was `artifact:non-source` (ci/ledger.mjs `artifactClass`: no code
extension) and pr.mjs wrote no temporaries for it, so no unit of it ran; the checker made it `proof/language-not-read`
(94 of the 7,054 changed files of the stored 447, 1.3 %; 85 more were `proof/killed` runs of the same pull requests).

## What the class is

A file the repository's own build hands to a compiler it installs, which emits one JavaScript module (and a source
map) that the rest of the program imports. The census of the 447 (`/root/lanes/hs-components/final.md` step 2) finds
two such kinds only: `.svelte` (immich, svelte 5.57.2; and 126 test fixtures of sveltejs/svelte) and `.vue` (n8n, vue
3.5.26, all `<script setup lang="ts">`); no `.mdx`, `.astro`, `.marko`. A component holds:

| part | what it becomes | lean's reading |
|---|---|---|
| the script's top level | the body of the component's instance function (Vue: `setup`, Svelte: the default-exported function) | that unit, run on drawn props |
| a function of the script | a function nested in the instance function | its enclosing unit (the instance) |
| a module script (`<script module>`, a plain Vue `<script>`) | the module's top level | the module unit, or its own units |
| the template | the render: the function `setup` returns (Vue), the instance function's body (Svelte) | the instance unit; a difference is "what the component renders, or hands its children (props, slots), differs on this input" |
| a style block | no JavaScript (CSS the bundler extracts) | a reason of its own: `component style` (ASK) |
| code only the browser runs (an event handler, an effect, an action) | client-form code the server form drops | a reason of its own: `component code only the browser module runs` (ASK) |

## The adapter (components.mjs)

One entry per compiler, never per repository: the extension, the module names the compiler is found by, and how it
compiles one text. The compiler is resolved as Node resolves it **from the component's own folder**, so the install the
repository declares (its lock) and the bench links (harness/lean_installed.py) is the one read, at its own version.

- `.vue`: `vue/compiler-sfc` (or `@vue/compiler-sfc`): `parse` then `compileScript(descriptor, { inlineTemplate: true,
  isProd: true, sourceMap: true })`, the production build's form (the template inlined as the render function `setup`
  returns; compiler-sfc 3.5 maps the render back to the template lines). A `lang="ts"` script stays TypeScript, so the
  types of the script reach lean; the TypeScript form wraps the options in the type helper `_defineComponent`, which
  returns an options object as it is (runtime-core `defineComponent`: `isFunction(options) ? ... : options`): its name is
  blanked in place (every position kept), so `export default {...}` holds the unit `default.setup`
  (common.mjs literalMemberUnits) and the run reaches it on the literal, not on the package's handle. A template-only
  component is `compileTemplate`'s `render`.
- `.svelte`: `svelte/compiler` `compile(text, { generate: 'server' })` (`'ssr'` before 5): the component as a function of
  its props that renders text, so no browser is needed in the run. The code only the browser runs is read from the
  compiler's own syntax tree (`parse(text, { modern: true })`): an event attribute (`onclick={...}`), an event, action,
  transition, animation or attachment directive, `bind:this`, an `$effect` rune (`browserRanges`); the client form is
  compiled too and only its hash kept. (A first reading took any source position the client form maps and the server
  form does not; the server form maps no child component's tag, so every tag line was browser-only.)

The result per side: the emitted code, its extension (`.ts` / `.js`), the decoded map (per emitted line, [column,
component line, component column]), the blocks (script, template, style, custom) and, for svelte, `browserOnly` and a
hash of the client form. A component inside the compiler's own package (its nearest package.json names the compiler's package), or one whose
compiler resolves outside every `node_modules` folder, is the repository's own compiler's input (sveltejs/svelte's
samples): the file is `test`, test data, decided by the test that reads it (the checks instrument; pair sfc_own_compiler). No compiler: `component compiler not installed: <module> does not resolve from
<dir>`; a version the compiler rejects: `component compile failed (<name> <version>): <message>` (the side named);
both are reasons on every edit of the file, never a silent skip.

## Routing (ci/ledger.mjs) and placing (pr.mjs, components.mjs mapRow)

The ledger compiles both sides, lists the units of each side's emitted module, and routes each changed component line:
a style or custom block line keeps its reason; a line whose changed columns (against the paired line of the other side) meet a browser range, or any line of a
component whose server forms are byte-equal while its browser forms differ, is `component code only the browser module
runs`; a line with emitted code goes where that code is (the spans its map segments cover, read as any
TypeScript edit: a unit, the module unit, the types unit); a line no form carries code for (a type, a closing tag, a
static attribute the compiler folds) is read through the emitted diff (git's diff of the two emitted modules): the units
each side's changed emitted lines lie in, or inert `no emitted code` when every emitted form is byte-equal (the compiler
erased the edit); a blank line is inert whitespace. pr.mjs writes the emitted modules as the temporaries
(`.lean_<side>_<pid>_<name><ext>` beside the component, so relative imports resolve as the component's do) and the run
reads them as any module; an imported component is its importer's world (exec/world.mjs assetModule): the importer's
observation is what it hands the child. Every row of a component is mapped back before the report: `lines`, every place
(`where.lines`), the hunk a witness is attributed to (`where.hunk`), and each `<file>:<line>` text, through the side's
own map, the place's text replaced by the component's own lines. The typed reading reads a component at its emitted
name (typed.mjs; two missing emits are never an equal emit).

## The obligation: no rule turns a behaviour change into "the same"

| pair | edit | lean | under its break |
|---|---|---|---|
| sfc_vue_template | `v-if="count > 0"` -> `>= 0` | `default.setup` WITNESS, witness at line 6, the hunk 6 | `hs-components`: artifact:non-source, no row |
| sfc_vue_script | a script function's threshold 9 -> 99 | `default.setup` WITNESS at the template line 10 that renders it, attributed to hunk 5 | `hs-components` |
| sfc_svelte_template | `{#if n > 0}` -> `n >= 0` | `Count` WITNESS at line 6, attributed to hunk 5 | `hs-components` |
| sfc_svelte_handler | `onclick={() => (n += 1)}` -> `+= 2` | `component code only the browser module runs` (ASK), no PASS | `hs-components-browser`: `Step` PASS-typed (the server form drops the handler: the false same) |
| sfc_vue_style | `overflow-x: auto` -> `hidden` | `component style` (ASK), no PASS, no unit row | `hs-components` |
| sfc_vue_type_comment | a comment in the props type | inert `no emitted code` (both emitted modules byte-equal) | `hs-components-erased`: ASK |
| sfc_svelte_unreached | a script function only the `onclick` calls changes | `Tally` ASK `component code the run never reached` (0 of 2 changed statements reached) | `hs-components-unreached`: PASS-bounded |
| sfc_own_compiler | a sample inside the svelte package itself | `artifact:test` (the checks instrument's) | `hs-components`: artifact:non-source |
| sfc_no_compiler | the svelte edit, no install | `component compiler not installed: ...` (ASK) | `hs-components`: artifact:non-source |

`node tests/hs-components.mjs` (LEAN_COMPONENT_MODULES names a folder holding the `vue` and `svelte` packages; the
pairs link it at their `node_modules`, as the bench links a side's install; unset, every pair is red naming it): the
seven green, each red under each break it names. tests/pr-pair.mjs gains `link`, `coverages` and `noPass`.

A bounded PASS of a component's unit rests on reaching the changed code; the run is the server form (svelte) or the
render (vue), which never calls code only the browser calls (a handler the template wires, a callback of a browser
API). A component row PASS-bounded while lane B reached fewer changed statements than it targeted
(`lanes.B.bound.search.statements`) is ASK `component code the run never reached` (components.mjs unreachedComponent,
applied with the row mapping in pr.mjs prReport).

## Bounds

- Svelte is read in its server form. A script function only a handler calls is declared there and never run: its
  changed statements are unreached, and the row is ASK by the unreached rule, not by the browser ranges. A callback a
  runtime function takes (`onMount(() => ...)`) is the world's to call.
- The props are drawn from the emitted module: Vue's TypeScript form types `__props` as `any` (the runtime props
  declaration holds the shape), svelte's server form is JavaScript (`refused:untyped-js` coverage beside the verdict);
  lane B still drives the unit and compares what it renders and hands the world.
- A Vue type-only import of props resolved from another file is read with the head checkout's files for both sides
  (compileScript's `fs`): it shapes only the runtime props declaration.
- The repository's compiler runs inside lean's ledger process (the same code the repository's own build runs).
