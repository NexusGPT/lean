# component-ext-table: removed-references and removed-imports read the compilers' table (lane m-reach, 18 Nov)

The g5 audit judged removed-references and removed-imports TOOL-BOUND: the component extensions (`.svelte`, `.vue`) were
written inline in pr.mjs (three `.replace` calls and IMPORT_CODE), though COMPILERS (components.mjs, a counted table)
already holds them, and removed-imports named alias heads inline. Now components.mjs derives `COMPONENT_INFIX` (a stem's
component or declaration infix: `Foo.svelte.ts`, `x.d.ts`) and `COMPONENT_EXTS` from COMPILERS, and pr.mjs reads them;
the alias heads (`$`, `@` at a part's start, `~` alone) are one named constant, `ALIAS_HEADS`. Same values, same
decisions; pr.mjs and components.mjs keep their line counts. Not built (a change of what the rule decides): reading the
repository's own alias maps (tsconfig paths, the runner's alias) in place of the heads; toolcount does not count the heads
(no TOOLS entry names them). Tests: removed-references, removed-imports, all passed before and after.
