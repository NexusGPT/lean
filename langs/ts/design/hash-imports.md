# The observed test mocks the module at the end of a chain past a "#" import (lane r3-hash-imports, 2026-11-17)

**Case.** immich's admin/backups route pages (the cp11-a pass): the written module test failed at load with "Cannot
destructure property 'env' of 'globalThis.__sveltekit_dev'". The page's chain reaches `$app/env/public` through
`#lib/components/layouts/AdminPageLayout.svelte`.

**What lean did.** Two separate things:

1. The writer's walk of the unit's load graph (new-test.mjs moduleLoadWorld) follows relative imports only. It did not
   follow a package.json imports specifier (`#lib/x`), so it never saw a module past it.
2. The observed test mocks only the packages no install holds (`lacking`). A module the load held because nothing
   resolves it (`held`: no file, no install, no manifest names it, as `$app/env/public`) was left to the runner, where
   its load fails.

Both are now done: the walk follows `#` specifiers through repo-map.mjs importsTarget, Node's own rule, and the
observed test mocks the held modules too (lackingOrHeld). That keeps the lead's rule with m-hard-ask: a module is mocked
when its load fails; a module that loads and is asked nothing stays real.

**What this does not settle.** For a `.js` target, lean's new-unit loader already resolves a `#` import, through
TypeScript's resolution. A `.svelte` component file imported from a unit, relative or `#`, is a handle on the new-unit
path (`module:#lib/Badge.svelte`, `module:./lib/Badge.svelte`): its component code is not read there. So immich's chain
through AdminPageLayout.svelte is still not walked. Reading a component's imports on the new-unit path is a separate
piece.

**Switch.** `LEAN_BREAK=hash-imports` turns both off, as before.

**Test.** tests/hash-imports.mjs builds a package whose imports map sends `#lib/*` to `./src/lib/*`. A page imports
`#lib/label.js`, which imports `./tag.js`, which imports `$app/env/public`. A read of the environment's names makes the
test the observed form.

- The written test mocks `$app/env/public` and not the package's own file.
- With LEAN_REAL_VITEST, a real vitest passes it: 1 passed, not skipped.
- It is red on 880e4c8f2f and under the switch: no mocks, and the real vitest fails "Cannot find module '$app/env/public'".
