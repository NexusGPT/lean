# render-runtime-table: the render runtimes' own knowledge in one counted table (lane m-reach, 18 Nov)

The g5 audit (work/da-v4/audit/g5-lean-since-16nov.md) judged hooks-stated, render-declared and hook-by-import
TOOL-BOUND: React and react-dom were named in deciding code three times outside the counted REACT_SPECS, and USE_NAME was
React's naming rule. exec/render-runtimes.mjs `RENDER_RUNTIMES` holds one row per render runtime with the values the code
held (hook modules, the hook-name rule, the package whose dependants export hooks, the packages a render needs, the
observed form's render text). exec/new-test.mjs reads the rows: `REACT_SPECS` is the rows' hook modules, `USE_NAME.test`
any row's name rule, `declaresReact` any row's `declares`, `rendersAt` any row's `renderNeeds` (installed, else declared),
`OBSERVED_RENDER` the first row's render. With the one row the table holds, every decision is the one made before; a
second runtime (a row) is read by the same code, except the render, which takes the first row until the unit's imports
select one (not built). Tests: react-reader, hook-by-import, observed-in-runner, no-observation, same checks before and after.
