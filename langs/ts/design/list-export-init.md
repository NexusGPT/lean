# list-export-init: a binding the load-init rewrite keeps exported (lane m-reach-list-export)

The load-init transform (exec/run.mjs initMarks, lane hs-other, design/hs-other-load-init.md) rewrites a module's own
`const x = <call>` into `let x; try { x = <call> } catch (e) { ... }`, so a load that throws there hands the throw to the
loader. It skips a statement marked `export`. It did not skip a binding exported later by a list: TypeScript's CommonJS
emit writes `exports.x = x` after the declaration it read, and the rewritten statements are new nodes, so the emitted
module never set `exports.x` and every importer read undefined. Found on a pull request's server code (a model, a router's
upload middleware made by a call and exported in a list): the unit threw "Cannot read properties of undefined" on every
input (m-reach out/g3: fixt.txt, probe-model.txt, g3runs.txt).

The rewrite now writes `exports.<name> = x` after the binding's assignments, for each name an export list of the module
gives it: `export { x }`, `export { x as y }`, `export { x as default }`, several declarators, a `let` or `var`. Left as it
was, with the reason: a later `export default x` (its own statement in the emit, kept by TypeScript); `export const x = ...`
(never rewritten); a re-export `export { x } from './m'` (no binding of this module; the module it names is fixed itself);
`export type { ... }` (no value). Test: tests/list-export-init.mjs (red on b188cba465 by assertion: the listed bindings read
undefined in an importer; `--break` red). LEAN_BREAK=list-export-init gives the old rewrite back.
