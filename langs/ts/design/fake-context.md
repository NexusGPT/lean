# fake-context: a context the world answers is no React context lean made

## What was missing

lean's hook runtime makes its own React contexts (exec/run.mjs `createContext`: an object holding `__leanContext`, with
`Provider` and `Consumer` objects holding `__leanProvider` / `__leanConsumer`). `useContext` and the deep render took any
value with a truthy `__leanContext` (or `__leanProvider`) for one of them. A context the unit's module imports from a
package the run fakes is a handle of the world, and every member read of a handle answers another handle, truthy: so the
handle was taken for a lean context, and its name (`displayName`, else `__leanContext`) was itself a handle.

Read on real cases (react#35503, `packages/react-devtools-shared/src/devtools/views/Components/Components.js`
`Components` and `SuspenseTab/SuspenseTab.js` `SuspenseTab`, both `proof/lean-class` with `harness: the lane B worker
exited (code 1) before a verdict; pending: observed`): the worker's stderr was `lean: unhandled rejection outside a unit
run: Error: fault: module:react-devtools-shared/src/devtools/views/Components/HookNamesModuleLoaderContext.default.__leanContext.toJSON`:
a stringify of the handle-name reached the handle's `toJSON`, the world's fault draw threw there, outside the unit's run,
and the worker exited 1 with no verdict. Where no fault was drawn, two renders named the context differently and the
unit was REFUSE render-impure.

## The rule

A value is a context lean made only when it is not a handle (`leanMade`: `!x.__isFake`); a context the world answers
takes the unit's own fallback, one handle per hook slot (`react:context:<the handle's path>`), as any value the world
gives.

## Limits

- The worker's death row names its exit code and phase but not the escaped error's words; that plumbing is not changed.

## Switch

`LEAN_BREAK=fake-context`. Test: `tests/fake-context.mjs` (a component reading a context imported from a faked package,
the head changes the output: WITNESS; REFUSE render-impure on bf6f3f1485 and with `--break`).
