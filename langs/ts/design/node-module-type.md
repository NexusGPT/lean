# node-module-type: no test node cannot load

Lane m-hard-survivors-writer-faults, from candidate 23c (0ddf4c395f). Switch: `LEAN_BREAK=node-module-type`.
Test: `tests/writer-node-module-type.mjs`, pairs `node_type_commonjs`, `node_type_module`, `node_type_none`.

## The fault

On the light counts of 20 Nov, eight proposed tests of three files of one pull request failed in the repository's
runner with node's own words: `Warning: Failed to load the ES module: <test>.ts. Make sure to set "type": "module" in the
nearest package.json file or use the .mjs extension.` The package's package.json says `"type": "commonjs"`, the units are
TypeScript written in module syntax, the runner is node:test (node's own loader, type stripping), and the package has no
test of its own.

Node 24 on machine 1, a package with `"type": "commonjs"` and a source `export function f`: an ES test in `.ts` fails to
load ("Failed to load the ES module"), an ES test in `.mts` fails ("does not provide an export named 'f'"), a CommonJS
test in `.cts` that requires the source fails (the source itself: "Failed to load the ES module"). With no "type" field
all three load (syntax detection). No test form loads such a unit under node's own loader.

## The rule (exec/environment.mjs nodeTypeRefusal)

For a runner whose row in the dialect table loads through node's own loader (`loader.ts` is `own`), a unit's file with an
ambiguous extension (`.ts`, `.tsx`, `.js`, `.jsx`) whose nearest package.json says `"type": "commonjs"`, whose text keeps
module syntax at run time (an import that is not type-only, an export declaration that is not type-only, `export default`,
an exported function, class, variable, enum or namespace that is not `declare`), and whose package's own selection names
no test near it, gets no test. The record (new:coverage) says why, naming the package.json and the type. The same reason
is given by the unit test, the observed test and the module test (its fresh-process form, the node:test row's).

A package whose own tests exist is left alone: they show the package runs its tests under something that loads them.
No runner or repository is named in the rule; the runner is read from the dialect table's `loader` column.

## What it does not do

It writes no test where none loads; it decides no file. It turns a failing proposal into a stated reason. A loader the
package's command names without any test of its own (`--import <loader>`) is not read.
