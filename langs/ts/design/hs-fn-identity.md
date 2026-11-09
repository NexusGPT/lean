# hs-fn-identity: a module's functions compared by where they stand

Lane hs-fn-identity. Path: the module unit, lane B (exec/run.mjs runModuleUnit, comparable, moduleDifference).

## The defect

A function value in an observation is a handle, `{ $fn: '#k' }`, k its side's first-sight number (fake.mjs
escapeHandle). The module unit renders, after the load (the numbering restarts there, fake.mjs resetEscapes), every binding
the side declares and then every export, both sorted by name. The comparison then drops the bindings only one side
declares (`comparable`), and an export only one side holds is a difference of its own, but the numbers those members took
stay spent: every function rendered after them reads one higher on that side. The comparison read the raw numbers, so an
unchanged export read as changed (`{"$fn":"#267"}` against `{"$fn":"#268"}`).

Measured on the hard set's 89 pull requests (records w9g25): five exports witnesses of that shape, each the shift of an
export the head adds before unchanged ones in key order (cline#13652 `combineUserInstructionConfigServices`, cline#13831
`WindowControls`, n8n#41805 `isSandboxWorkspaceInitialized` in two files, n8n#41890 `ListAgentMemoryEntriesQueryDto`). A
binding only the head declares that holds a function (`const double = (n) => ...`) shifts the same way.

## The rule

The compared bindings and exports have their handles renamed by first sight in what is compared (canonHandles, the
renaming the render-purity check already uses for two renders of one state), the exports both sides hold laid out before
the ones a side holds alone (fake.mjs sharedFirst). The trace and the armed work keep their numbers: they are numbered
from the load's start, in their own order, and are not renamed with the bindings (one joint renaming would conflate the
load's #0 with the bindings' #0, the two numberings resetEscapes separates). moduleDifference reads the renamed values
and keeps its shape (the key, the two sides through witnessSides, the statement lines from the raw observations' marks).

What a function compares by: its place among what both sides hold, and which other places hold the same function. An
export that comes to hold another function (`export const normalize = loose` for `= strict`) is still a difference
(pair hs_fn_identity_held).

## Why not the text hash

fnHash keys a function by its source text. A text key would make a module witness rest on function text: a body
reformatted or refactored with the same behaviour would be a difference of the module unit, the very kind of witness
tests/run.mjs restsOnFunctionText refuses, and the rendering's own contract is "a function by its handle, never its
text". What an exported function does is its own unit's observation (pair hs_fn_identity_body: the body changes, `save`
is the WITNESS, the module unit is PASS-bounded on both trees, before and after the rule).

## Known limits

- Two exports that swap their functions (`a = f, b = g` to `a = g, b = f`), both functions held on both sides, compare
  equal at module level: the place is the same, the function is not. The two units' own runs see the swap (each behaves
  as the other did); the module unit does not.
- A shared export whose value holds a function the head adds earlier inside it (a record growing a method) renumbers the
  functions after it within the compared view; that export differs already, and the later ones may read as differing
  with it.
- A closure over different values or a bound method is one place, whatever it closes over: as before.

## Pairs and break

- hs_fn_identity_shift: the head adds a module binding holding a function; WITNESS before, PASS-bounded with the rule;
  break row `hs-fn-identity`: WITNESS.
- hs_fn_identity_added (pr): the bench shape; the witness names the added export (`$absent` against the head's function)
  with the rule, the first shifted unchanged export (`#0` against `#1`) under the break.
- hs_fn_identity_body, hs_fn_identity_held: guards, the same verdict before and after.

LEAN_BREAK=hs-fn-identity: the side's own numbers, as before.
