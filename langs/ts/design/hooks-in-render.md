# hooks-in-render: a unit that calls a React hook is observed inside a render

## What was missing

When no case of a new unit can be restated, lean writes the observed form (design/observed-in-runner.md): the test calls
the unit on its drawn plain inputs, twice, and asserts both runs agree and one input at least returns. For a React
component or a custom hook the call was a plain function call. lean's own run answers hooks through its React model
(new-unit.mjs `loaderModel`, `host.react`), so lean saw returns. The real React sets its hook dispatcher only inside a
render: outside it every input throws (`Cannot read properties of null (reading 'useState')`, "Invalid hook call"), and
the test fails in the runner with "expected false to be true".

Counted before the change (rs-a-full / rs-b-full, files whose every open piece is a proposed test that failed in the
runner, `work/mine.py`): 4 files on the observed form (cline#15130 hub-startup-screen.tsx, cline#15097
quit-hold-handler.tsx, cline#14117 remote-environments-view.tsx, Checkmate#3980 EgressBanner.tsx), 1 more on the writer
form (Checkmate#3288 useSettingsForm.ts, not covered here).

## The rule

`hookCaller(file, unit)`: the unit's own body (a top-level function or const, a wrapper's function argument such as
`memo(() => …)` included; functions nested in the body excluded) calls `use`, `useX` or `R.useX`. Where it does and the
install on the way up from the test holds react and react-dom (`rendersAt`), the observed text calls the unit through
`rendered`: a probe component calls it and keeps what it returns, rendered by react-dom/server's
`renderToStaticMarkup` (no DOM needed: any test environment), from the react the unit's folder resolves. The outcome of a
component is then its element tree, compared by the observed form's shape across the two runs.

## Measured by hand

| case | stored text (bench) in the repository's real vitest | render form |
|---|---|---|
| cline#15130 HubStartupScreen (desktop-app, vitest 4) | every input throws `reading 'useState'` of null; 1 failed | 1 passed |
| Checkmate#3980 EgressBanner (client, the checker's vitest 3.2.4) | 1 failed (hooks of null) | 1 failed: every input now throws `could not find react-redux context value` |

## Limits

- A component that reads an app context (a redux store, a router) still throws inside the bare render: the provider is
  the app's, not lean's to invent (EgressBanner's `useFormatDate` calls `useSelector`).
- The writer form (cases with expected values: Checkmate#3288 useSettingsForm) still calls a hook directly.
- Effects do not run in a server render (`useEffect`); a component whose return depends on an effect is observed as its
  first render.
- A repository whose setup fails a test on `console.error` fails on React's server-render warnings.

## Switch

`LEAN_BREAK=hooks-in-render`. Test: `tests/hooks-in-render.mjs` (11 checks; 6 fail under `--break`; part 3 runs the text
under `node --test` against a real react + react-dom: `LEAN_REACT_MODULES`, skipped and said so when none is found).
