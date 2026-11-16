# load-binding-readers and case-run-record (lane m-speed)

## What it fixes
reach-steps-once (design/reach-steps-once.md) lets the writer's resumed walk read the whole reach inside its bound. On
three.js#34402 the whole reach then holds build/three.webgpu.js:75912, a top-level declaration:
`const GPUShaderStage = (typeof self !== 'undefined' && self.GPUShaderStage) ? self.GPUShaderStage : { VERTEX: 1, ... }`.
Its read of `self` is at load-time code, so the walk noted it with place '' and closed the load stubs for every case.
Before, the bounded walk stopped short of it, and the cases were admitted on the entries read so far. With the whole
reach, VXGINode.get_bounces lost its kill on line 253 and sampleDirectional, the planted function of ~h1, lost its
written test.

The cases never read that binding. Its readers (gpuShaderStageLib, another such declaration, and three backend
functions at 81625, 84039, 88654) were marked by the writer's loader and not entered by the case's run.

## Mechanism 1: load-binding-readers (exec/new-unit.mjs unitWalk, exec/new-test.mjs loadsOf)
A top-level variable statement whose initialisers only read (no call, `new`, tag, assignment, update, delete, await,
yield, function or class) does nothing at load but set its bindings. A world value it read reaches a case only through
a read of one of those bindings.
- The note's place is a token for that statement, not ''. So the entry holds the walk, as an entry inside a function
  body does (hs-newunit-world3 rule 7).
- As the walk reads the reach, each reference to such a binding records its place (`readers`): the function body
  holding it, another such declaration (followed through), or '' at any other load-time code.
- At the end of each stretch of the walk, the token becomes those places (expandBinds). A token no reader reached stays
  a token, which neverRan never answers.
- new-test.mjs neverRan then answers the entry per case from the case's run record, as it does for function bodies.
- loadsOf's partial-walk path (packageFree, a walk stopped short) also counts an entry neverRan answers for the case as
  answered. Before, such a path required that no unanswered entry be seen at all.

## Mechanism 2: case-run-record (exec/new-unit.mjs withRunRecord)
withDriveReach keeps the case's run record (ranFunctions, reachedIn, dynamicImports) as non-enumerable properties.
Four copies of a case dropped it: new-unit.mjs's two admitted-call pushes and the stand-in search case, and
new-test.mjs's searched-case copy. So for those cases neverRan had no record, and every entry in them refused.
withRunRecord carries the record onto each copy. Enumerable keys and their order are unchanged.

## Switches
- LEAN_BREAK=load-binding-readers: the place is '' and the partial path refuses on any such entry, as before.
- LEAN_BREAK=case-run-record: the copies drop the record, as before.
- Both are off when reach-steps-once is off, so LEAN_BREAK=reach-steps-once restores the whole earlier behaviour.

## Proof
- tests/load-binding-readers.mjs: `total` (constructs a class one member of which calls the reader, runs another) admits
  8 of 8 inputs; `staged` (calls the reader) stays refused. Each switch turns total red (0, 2). The base tree
  (6794285b0f) fails it by its assertion (usable 0).
- three.js#34402 units and rows before and after: see the dossier.
