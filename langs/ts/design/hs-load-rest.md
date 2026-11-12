# The small causes that leave a unit without a decision (lane hs-load-rest)

## Census

The lead's run of 38 whole pull requests (machine 1, `/root/runs/lead-loop38-b650e85691-w9g45`) and the full run of the
447 (machine 2, `/root/runs/lead-447-968f`): every undecided piece whose reason is one of proof/unlisted, load-failed,
loader, removed-unit, asked, failed, lean-class, import-missing, module-level, not-callable, joined to lean's own row
(coverage token and reason words). Script: `/root/lanes/hs-load-rest/measure/scripts/census447.py <run dir>`; the
grouped table is in `/root/lanes/hs-load-rest/final.md`. One mechanism holds most of them: on the 447, 453 files carry
a types unit `(types)` ASK "the emitted JavaScript differs in <the file>", and 279 of them have no other undecided piece;
on the 38, 13 files (5 with no other). The rest are tens of files each (removed units 132, loaders under 20 per words).

## Rule T: a types unit's own change, where its hunk is shared, is read by declaration

### The gap

Lane hs-edits-outside's rule 1 (design/hs-edits-outside.md) reads a pseudo-unit's own change by its own hunks put back
(ci/ledger.mjs ownHunksText): "a hunk shared with another unit is put back whole". A -U0 hunk is a run of changed lines
git aligned as it found shortest, not as the code is built. A new function written below a new interface member is one
hunk; git pairs the parent's closing `}` of the interface with the new function's, so the hunk holds the member, the
interface's `}` (the types unit) and the whole new function (its own unit, NEW). Put back, it takes the function out,
the emit differs, and the types unit is ASK, though the type text changes nothing that runs. Reproduced on cline#14879
`sdk/packages/shared/src/provider-auth.ts` (measure/repro/pa). A JavaScript file's JSDoc (the types of a .js file, the
types unit's) written above a new method is the same shape: the comment and the method are one hunk.

### The rule

When a hunk that holds an edit of the types unit also holds an edit another unit owns (any edit not the types unit's and
not inert), the types unit's own text is built from the two trees instead of the hunks (`ownTypesText`, pr.mjs):

1. An edit of the types unit that lies wholly in trivia (no token of its side's tree meets it: a JSDoc block, a comment)
   is blanked on the head side (its characters made spaces, its line breaks kept). An old-side one is nothing to put
   back: the emit is read with comments removed (typed.mjs readingOptions). A triple-slash line or a `@jsx` pragma is
   the exception (the compiler reads it into the emit): such an edit is read as code (step 2).
2. Any other edit of the types unit names its declaration on its side: the top-level statement holding it, or, in a
   class, the member holding it. Each declaration has a key from its tree (kind and name, an import's or export's module
   and names, a member's name, kind and static-ness; with its rank among same keys). The head's declaration is replaced
   by the parent's of the same key (its text from its first token to its end, as typed.mjs unitTexts puts a function's
   parent node back); a declaration only the head has is taken out; one only the parent has is put after the head's last
   statement (a member: before its class's closing brace). A statement with no key (an expression statement) makes no
   text: the unit is read by its hunks, as before.
3. The text goes to the typed reading as any pseudo-unit's text does (typedChanges[].reverts): PASS-typed when the head
   with it emits byte-equal JavaScript in every file the change's types reach; else ASK as before.

A hunk the types unit holds alone keeps rule 1's text (nothing changes there).

**Proof obligation.** As rule 1's: the head with the unit's own change put back emits byte-equal JavaScript (comments
removed) for every file of the reach. The text put back is a superset of the unit's own change at declaration grain
(the whole declaration a type edit lies in), as rule 1 put back a superset at hunk grain: an equal emit is a claim about
the declarations together, and a declaration that also holds another unit's change (a class whose method changed)
makes the emit differ, so the unit stays ASK, never a false PASS-typed. A parent-only declaration is read in the head's
program, where it is put: type text emits nothing wherever it stands; a declaration that is not type text (an enum, a
namespace with values) emits code there and the unit stays ASK.

**Where the change DOES change behaviour, lean says so** (pair `types_shared_hunk`): a type alias read by a decorated
field under emitDecoratorMetadata, its edit in one hunk with a new function: the declaration put back changes the
importer's `design:type`, so the types unit stays ASK naming it. `LEAN_BREAK=hs-types-by-declaration`: the shared hunk
is put back whole, as before (the types unit ASK "the emitted JavaScript differs").

## Rule R: a removed unit compared through the units that called it

### The gap

A unit present at the parent and absent at the head is a row of its own, coverage `removed`: "lean compares no removed
unit" (447: 132 files, 33 with no other undecided piece). The census (`measure/scripts/refcensus.mjs` over the 447's
removed pieces of modified files, blobless checkouts on machine 1): of 333 pieces, about 200 are a function or a class
member whose every reference in the parent's file lies in a unit that has its own row in the run (a changed unit), and
the head's file names it nowhere: a helper inlined into, or dropped by, its changed callers. 32 pieces are moves (a new
unit of the same name in another file of the PR: a later rule); 44 had no reference in the parent file at all.

### The rule

`removedThroughCallers` (pr.mjs, the `removed` phase after the callers phase): a removed function or member (named,
not a constructor, not nested) is `covered-by` the units holding its parent references when

1. it has at least one reference in the parent's file outside its own text (an identifier for a function, any name or
   string key equal to it for a member), each inside a top-level unit (a nested unit is its enclosing unit's), none at
   module level (a reference the module's evaluation holds, `{ a: f }`, is no call any row compares);
2. each of those units has a row of this run: a changed unit, or a removed one already compared so (a fixpoint);
3. the head's file names it nowhere (a reference left would be a caller of nothing: no comparison holds it);
4. when other files may name it (a member, an exported function, any function of a script file, a file with an
   `export { }` list): no other file of the parent or of the head names it as a word (`git grep -w -F`, every file).

Then the parent side of each of those rows runs the removed code wherever the parent reached it, and the head side
what replaced it: the removed unit's behaviour is part of what those rows compare, exactly as a nested unit's is part
of its enclosing unit's. The row keeps coverage `removed` and verdict null, carries `covered-by: <the units>` and says
so in its reason; the checker reads such a piece through those units' rows (harness/da/outcomes.py lean_pieces skips a
covered-by row), so a file decides once they do. Any other removed unit keeps its own row.

**Proof obligation.** None of its own: the claim is the callers' rows' (their WITNESS, PASS, ASK, budget stop), which
compare both versions of each caller with the removed code reachable on the parent side. A reference the search misses
would be a hidden caller; the search is syntactic and over-approximates (every name equal to it in the file; for a
member, every word equal to it anywhere in the repository on either side), so it can only keep a row removed.

**Where it does not hold, lean says so** (pair `removed_through_callers`): `unused` (no reference) and `Store.legacy`
(another file, unchanged, still calls it) stay removed rows; `clamp` (called from the changed `total`) and the private
`Store.label` (called from the changed `Store.add`) are covered. `LEAN_BREAK=hs-removed-through-callers`: every removed
row is its own, as before.

## Rule J: the module preparation keeps JSX places and duplicate declarations valid

### The gap

Lane B loads a file through its marks (exec/run.mjs compileWithSites: statement marks, probe marks, meet marks, then
TypeScript's emit). Two of the marks' rewrites leave a program the emit or V8 rejects, so the module never loads and
the unit is `load failed` (447: "Debug Failure. Unexpected node. Node CallExpression was unexpected." 26 pieces of react
test files; "Identifier 'X' has already been declared" 4 files):

1. A probe that wraps an expression in a call (exec/search.mjs meetMarks `ro`, valueMarks `v`) can wrap the value of a
   JSX attribute or a JSX child: TypeScript's JSX emit takes only a string, a `{ }` or an element there.
2. patch.mjs statementMarks wraps each function body in `try { }`. A body that declares one function name twice (legal
   at function level: both hoisted, the last is the binding) then holds two block-level declarations of one name, a
   SyntaxError under the strict mode the emit adds.

### The rule

1. `jsxPlaces` (exec/run.mjs), the emit's last before-transformer: a JSX attribute value or child that is not one of
   the forms JSX allows is put inside `{ }`. The braces evaluate the expression as the attribute or child would: the
   value is unchanged. LEAN_BREAK=hs-jsx-places.
2. `twiceDeclared` / `declarationsFirst` (patch.mjs): in a body that declares one name twice, the marked emit puts the
   body's function declarations before the `try` (where the language hoists them: each is initialized at the body's
   entry either way, the last of a name the binding), and the unmarked emit is reordered the same way, so the two list
   their functions in one order (compileWithSites pairs them by place). LEAN_BREAK=hs-duplicate-declarations.

**Proof obligation.** None of a verdict's: both are rewrites of lean's own instrumentation that keep the program's
meaning (a braced JSX value is the value; a hoisted declaration's binding is the same at every point of the body).
Pair `duplicate_declarations` (WITNESS; under its break `load failed: Identifier 'fmt' has already been declared`).
Rule J.1's red is the real file (no small pair puts a meet probe on an attribute): react#35598
`packages/react-server-dom-webpack/src/__tests__/ReactFlightDOMNode-test.js`, check.mjs replay of
`describe('ReactFlightDOMNode')#1` in a depth-1 fetch of the PR's commits (lane measure/co/react): base `Debug Failure`
in 5 s; with J.1 the load reaches `ClientRoot already declared` (J.2); with both the module loads and lane B runs.
3. `asCastAt` (exec/flow-syntax.mjs): a Flow cast `expr as T` whose T is Flow's own type grammar (`as component(...props:
   P)`: react-devtools' Profiler views; TypeScript reads `as component` and fails at the `(`; the stripper had readings
   for `(x: T)` casts only): the word `as` after a value, whose Flow type (readType) reaches past the failing place, is
   blanked with its type, as any cast is erased. Pair `flow_as_cast` (WITNESS; LEAN_BREAK=hs-flow-as-cast: `load failed:
   Unexpected token ';'`). react#36944's CommitFlamegraphListItem.js, CommitRankedListItem.js and Profiler.js (both
   sides; `measure/scripts/flowcheck.mjs <tree> <file>`: the host text emitted and parsed by V8): base `Unexpected token
   ';'`, head parses.

## Rule M: a moved unit is compared with itself where it was

A removed function whose name the head of its own file imports from another file of the change, where the head
declares it as a changed unit (react#35986: `getInternalReactConstants` from renderer.js to
shared/DevToolsFiberInternalReactConstants.js; 447: 32 moved pieces, `measure/moved447.txt`), was two undecided pieces: a
removed row and a NEW unit with no parent. `movedUnits` (pr.mjs, phase `moved`) gives the new unit's task the parent of
the file it left as its parent: check.mjs already takes two files (`--parent a --candidate b`), so lane B (and lane A)
compare the old function in its old place with the new one in its new place; the row stays the new file's (a witness
is placed on its head lines) and says `movedFrom`; the removed row is `covered-by: <file>::<unit>`.
A guard keeps lean's loading out of the claim (`sameImports`): every name the unit reads that either file imports is
imported by both from one module (one package specifier, or relative specifiers naming one file). react#35986's
`ReactSymbols` is relative in renderer.js and named by the workspace package in the new file; lane B loads the first as
source and the second as the world, and gave a WITNESS that is lean's, not the program's (a probe run before the
guard, `measure/repro/mv-runs`): with the guard the unit is NEW and removed, as before.
**Proof obligation.** The comparison's own (PASS-proved, PASS-bounded, WITNESS), between the two versions of the one
function the program calls by that name: the head file imports it from where it went, and the names it reads are bound
to the same modules in both places. Pair `moved_unit` (wrap
PASS-proved, clamp WITNESS: `n + 0` turns -0 into 0, label kept NEW: its `pad` is ./util in one place, a package in the other); LEAN_BREAK=hs-moved-units: NEW and removed, as before.
