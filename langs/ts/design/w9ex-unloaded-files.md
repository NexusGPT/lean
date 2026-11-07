# w9ex: a file the unit's load never linked runs no code at load

Lane w9ex, on lane w9ew's head. Replaces w9ew's rule (a file of another package the load never linked is unlinked whole),
which lost pair new_unit_test_imports' `gauge` row and the script check `reach-resolve`: a workspace package reached
through `import type` whose method body names `document` (Meter.read) got a test, though lane w9au reads that body as
code the unit runs when it calls the method on the instance handed in.

## What the walk read wrongly

The checker's program follows an import the compiler erases (`import type { Query } from '@n8n/api-types'`, a name used
only as a type), so the reach walk reaches the class's declaration file. The sandbox load never linked that file: no
`import` of it with a value survives compilation, so no module of it was evaluated under the unit. The walk read its
class as a class the call reaches, and three notes refused the unit on code that never ran under it:

- `a class the call reaches runs code at load, and loading asked the world`: the class is built from a heritage call
  (`extends Z.class({...})`), and loading (of other files) asked the world (`call module:@n8n/di.Service`);
- `a package binding X is read without a trap`: the heritage call's object literal reads `threadTitleSearchSchema`;
- `a top-level statement of a file the call reaches runs at load`.

n8n#41890~h1 (hard set) was refused on the first, then on the second once w9ev named the binding's own package.

## The rule

A source file is **loaded** under the unit when the sandbox load linked it (`loaded.graph`, as lane w9eh reads it) or a
dynamic import of the reach links it when the unit runs the import (the imported module and every file its value imports
reach: a side-effect import, an `export ... from`, an `import x = require()`). Every other source file of the reach is
**unloaded**: its members may run under the unit (an instance handed in, a method called on it: their bodies are read
as before, so `gauge` stays refused on `document`), but its load-time code never does. For an unloaded file the walk
reads nothing of:

- a class's heritage clause and decorators, a member's decorators;
- a static initialiser and a static block;
- a top-level statement that is no declaration (an expression, a branch, a loop, a try, `export default call()`);
- the three notes above, which read loading's own requests into code that ran under the load.

A package lean faked stays unlinked whole (lane w9eh): its members are the fake's. When the load linked nothing or not
the unit's own file (the graph is unknown), every file is read as loaded, as before.

The rule reads the load's graph and the syntax of a file, never a package name, a repository or a unit. w9ew's package
rule read a package name: it lost the workspace package the loader reads from its source (lane w9au, w9ee) whenever the
unit's package differed, whether or not the package was loaded.

## Pairs and checks

| pair or check | w9ew | this lane | under `LEAN_BREAK=w9ex-unloaded-files` |
|---|---|---|---|
| new_unit_test_type_only_package (a class from a heritage call, a static initialiser naming window, `import type`) | test | test | no test: the heritage call and the initialiser refuse it |
| new_unit_test_imports `gauge` (Meter.read names document, `import type`) | test (wrong) | refused: names document | refused |
| new-unit-test.mjs `reach-resolve` (a workspace package read from its source) | FAIL | PASS | PASS |
| new_unit_test_dynamic_import (the helper's statements walked when the unit imports it) | test | test | test |

## Measured

n8n#41890~h1: hit on w9ew (`only1-w9ew`), measured again on this head (`only1-w9ex`).
