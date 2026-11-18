# compilers-table: each component compiler's own names in its COMPILERS row (lane m-reach, 18 Nov)

The g5 audit (10 to 16 Nov, part A) judged hs-components-browser (row 47), component-stylesheet (54),
component-stylesheet-paths (55) and component-handler-props (57) TOOL-BOUND: Svelte's syntax-tree node names (the code
only the browser runs, the component tags, the `$effect` rune) sat in function-local sets, the stylesheet reading
branched on the name 'vue', and the stylesheet's package prefix `~` was inline. Each compiler's row of COMPILERS
(components.mjs) now holds `styles` (its stylesheet reading), and Svelte's row `browserNodes`, `componentTags` and
`browserRune`; `STYLE_PACKAGE_PREFIX` is one named constant. The code reads the row (`c.entry`). Same values, same
decisions; components.mjs keeps its line count. Tests: hs-components, component-stylesheet, component-handler-props
and the sfc_* pairs, the same checks before and after.
