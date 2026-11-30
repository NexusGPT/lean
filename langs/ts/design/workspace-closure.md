# A workspace member whose closure is the repository's own code loads as code (workspace-closure, 30 Nov)

## What was read

Real record hs179a (n8n#41825~h3 on lane/h32-drive ed740c7ffc): 25 of 28 cases dropped at re-observation, "the test reached
the world and failed (...): get module:@n8n/constants.Time.seconds; get module:@n8n/constants.Time.seconds.toMilliseconds".
`@n8n/constants` is a workspace member of the same repository (packages/@n8n/constants: main `dist/index.js`, module
`src/index.ts`, no runtime dependency; tsconfig.build.json rootDir `src`, outDir `dist`). lean maps it to source for types
(common.mjs manifestSources), but the run links it as a recording fake: exec/new-unit.mjs resolveModule loads a workspace
member's source only with an install (LEAN_INSTALLED_PACKAGES and a node_modules at the root), else the manifest's
dependency list makes it external. Its own comment gives why: "on a bare checkout it met stand-ins at load and units lost
their tests (129 -> 92 on 28 pull requests, 13 November)".

Size on h108t92 (89 pull-request heads, counts only): 238 units with a world record; 174 with a package answered by a handle
at load; 126 of them read a workspace member whose manifest was read (cline 80, n8n 46); members with no runtime dependency
among the 11 read: `@n8n/constants` only; units reading it: 7.

## The rule

Without an install, a bare specifier naming a workspace member of the checkout whose entry the project's resolution maps to
a source file of the checkout (the member's own manifest and tsconfig) is loaded as that source, when the member's runtime
dependencies (`dependencies`, `peerDependencies`, `optionalDependencies`) are none or are members loadable the same way (a
closure of the repository's own code; a cycle is judged by the rest of the cycle). A dependency that names no member of the
workspace (third-party) anywhere in the closure keeps it lean's handle, so the 13 November loss does not return. The runner
model that re-observes and checks the written test loads through the same function, and the written test writes no stand-in
for such a member (it is no package of the world).

## Measured (tests/fixtures/workspace-closure, --n 30, seed 1)

- `Clock.stamp` (a handed-out function divides by the leaf member's constant and sets a header): off, `probe-units` a handle at
  load, 1 case, numeric-conversion mutant 0 of 1, 6 of 8 killed; on, no package row of it, 2 cases, check 2 of 2,
  re-observed 2 tried 0 dropped, numeric-conversion 1 of 1, 7 of 8 killed, the test asserts the real results ("Wait" "2", "1").
- Controls: `probe-heavy` (a third-party dependency) and `probe-absent` (no source in the checkout) stay handles both ways.
- Load cost (plain timing of the unit's whole check on machine 1): on 3.5 s, off 3.9 s; the controls 2.3 s both ways.

Switch `LEAN_BREAK=workspace-closure`. Test `tests/workspace-closure.mjs`.
