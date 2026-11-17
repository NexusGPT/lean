# A React hook is decided by its import, not by its name (lane r3-hook-import, 2026-11-17)

**The fault.** hookCaller (lane p-runner-fail, used by r3-react-reader 24e515cb56 and by hooks-in-render) took any call
of `use`, `useX` or `x.useX` for a React hook. A Vue composable is named the same way. n8n#42094's
usePagedAssistantAgentThreads calls `useRootStore()` (a store) and got "calls a React hook in its own body: a plain call
of it throws outside a render". That meant no stated test, and an observed test rendered through react-dom where one was
installed.

**The rule.** A call is a React hook's when it goes to one of these:

- a member react exports: `useState` imported from 'react', or `React.useMemo` / `R.useX` through the default or
  namespace import of 'react' (also 'preact/hooks', 'preact/compat');
- a function of the repository whose own body calls a hook: a function of the same file, or the named or default export
  of a module imported by a relative path, followed through its import (at most 40 functions);
- a `use…` export of a package that itself depends on react: its package.json, found in node_modules on the way up,
  lists react in dependencies or peerDependencies.

A package the checkout does not hold counts as a hook only when the nearest package.json of the unit's file declares
react. Anything else is not a hook, whatever its name.

**Switch.** `LEAN_BREAK=hook-by-import` decides by the name alone, as before.

**Test.** tests/hook-by-import.mjs:

- a Vue composable calling vue-router's `useRoute` (a package declaring vue, not react): no hook;
- a `use…` function calling a same-file `use…` that calls nothing of react: no hook;
- `useState` from 'react': a hook;
- `React.useMemo` through the default import: a hook;
- a custom hook imported by a relative path, whose body calls `useState`: a hook;
- the writer gives the Vue composable no React-hook refusal.

It passes 6 on the change. On bb81b72f11 3 fail, and under the switch 3 fail.

**Where a render can run (render-declared).**
- rendersAt also accepts the nearest package.json on the way up when it declares react and react-dom. The checker
  installs the lockfile before the runner runs, and lean may read a checkout with no install.
- So the hard set's Checkmate#3288~h1 useSettingsForm (useMemo, react-dom declared, no install read) is observed through
  a render instead of refused.
- LEAN_BREAK=render-declared: the install alone, as before.
