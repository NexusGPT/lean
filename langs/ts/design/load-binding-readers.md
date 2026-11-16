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
A top-level variable statement whose initialisers only read does nothing at load but set its bindings.
- Not "only reads": a call (optional calls included), `new`, a tag, an assignment, an update, delete, await, yield, a
  function or class, a spread, a destructuring pattern, or a template with expressions (its toString).
- Reads: a `typeof` and a member read of a world handle.

A world value such a statement read reaches a case only through a read of one of its bindings:
- The note's place is a token for that statement, not ''. So the entry holds the walk, as an entry inside a function
  body does (hs-newunit-world3 rule 7).
- As the walk reads the reach, each reference to such a binding records its place (`readers`):
  - the function body holding it;
  - another such declaration (followed through);
  - '' at any other load-time code.
- References in other modules are the walk's own resolution of an import, an `export *` or a re-export. The checker's
  alias chain resolves each to its declaration, and a namespace member read `S.STAGE` resolves to the same. An import
  or export clause names the binding and is no read.
- A reference no one can resolve keeps the stop: the file's bindings read where no reference says ('' for each). This
  covers a namespace held as a value (passed, kept, spread, a computed member) and a dynamic import whose namespace is
  kept. A dynamic import's named reads are read at the import's place. CommonJS `module.exports = { X }` and
  `export default X` are load-time code: ''.
- At the end of each stretch of the walk, the token becomes those places (expandBinds). A token no reader reached stays
  a token, which neverRan never answers.

Only on a walk read whole: loadsOf's complete path asks neverRan. The partial-walk path (packageFree) is unchanged: any
unanswered entry seen refuses, so a walk cut short never admits through this rule. That follows the lead's ruling that
a result existing only because the walk stopped early does not stand.

A case admitted this way names on its record (`unreadBindings`) the entry, the bindings, where they are, how many
readers the walk met, and `ran: 0`.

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
- tests/load-binding-readers.mjs, both directions:
  - `total` admits 8 of 8 inputs and names STAGE.
  - These keep the stop: `staged` (a reader in the binding's own module), `importedRead` (through an import in
    another module), `viaNs` (a namespace member) and `opaqueTotal` (the namespace handed on as a value in its reach).
    With the opaque mark removed, opaqueTotal admits 8, so the condition is what refuses it.
  - Each switch turns total red. Batch 5 (f0263c72a3) fails the test by its assertion (usable 0).
- On three.js#34402 the member and the planted function's whole walks do not fit their bound. So, with the walk read
  whole only, neither get_bounces's kill nor ~h1's test returns: that is the code's defined answer under the ruling.
- three.js#34402 units and rows before and after: see the dossier.
