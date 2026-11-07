# hs-other: a binding whose initialiser threw at load holds lean's answer, and differing load throws run the unit

Lane hs-other, on lane/w9fg at 74ffdd318e.

## The gap

Lane w9ep (rule 6, `loadInner keepThrow`) runs the unit when its own module's top level throws, provided both sides
threw the same. In a script that parses a file it reads, the throw comes from lean's own world. An example is
`const model: MetaModel = JSON.parse(fs.readFileSync(metaModelPath, "utf-8"))`, where the file is fetched by another
build step and is absent from the checkout. While modules load, the fs model holds a drawn text (w9ep rule 3), and that
text is no JSON. The binding then stays in its dead zone, and the unit reads it on every input:
`ReferenceError` on both sides, PASS-bounded ("every input threw before it").

Census (typescript-go#4030~h1, `patchAndPreprocessModel` in `internal/lsp/lsproto/_generate/generate.mts`, check_one on
74ffdd318e): PASS-bounded, "no input completes line 816 … every input threw before it (first: ReferenceError)", on
both sides. `metaModel.json` is in the folder's `.gitignore` and comes from `fetchModel.mts`.

A second gap stood behind it. The script's own top level calls the unit, so once the load goes on, the mutant's change
throws inside that call (`TypeError: Cannot read properties of undefined (reading 'kind')`), while the parent throws
later, in its own check of lean's answer. The two loads threw in the same top-level statement, but differently, and w9ep's
rule made that `ASK (load failed)` before the unit ran at all.

## The rules

1. **A binding of the unit's own module whose initialiser threw while the module loaded holds lean's varied answer for
   it.** `compileWithSites initMarks` rewrites a module's own top-level `const|let|var x = init` into
   `let x; try { x = init } catch (e) { x = state.loadInit(file, "x", e) }`. It only does so when `init` makes a call
   outside a function of its own, is not itself a function or class (whose name is the binding's), and does not await,
   and never for an exported or ambient declaration. `sandbox loadInit` answers only in the unit's own module and only
   while it loads. The answer is `env.answer('load:<name>')`, the varied answer an imported module's unset state cell gets
   (w9bm), named by the binding alone so that both sides ask the same question. A harness stop, a budget and a free name
   throw as before, and every other module throws as before. The throw is kept (`env.loadInits`). When the sides'
   initialisers threw otherwise, the load fails as before.
2. **Two loads that threw in the same top-level statement, otherwise, run the unit.** `sandbox` notes the top-level
   statement the unit's own module is running (`siteState.enter`, the module marks). `loadThrew.at` keeps it. When every
   side threw at the same statement with different errors, the unit runs from the state each load reached. A difference
   in its own runs is a WITNESS. With none, the verdict is the load's failure, ASK as before (`loadDiffers`). One side
   throwing alone, or throwing at another statement, fails the load at once, as before.

Both rules read the program's shape (a top-level declaration's initialiser, the statement a load threw in) and a run
(which side threw what), never a name of a file or package.

## The pair

`tests/pairs/world_load_init`: a script parses `/app/model.json` into `model`, and its last statement is
`process.exit(total())`. The candidate's `total` reads one element past the end.

| tree | lane B `total` |
|---|---|
| 74ffdd318e (base) | PASS-bounded (ReferenceError on every input) |
| with the rules | WITNESS |
| `LEAN_BREAK=hs-other-load-init` | PASS-bounded |
| `LEAN_BREAK=hs-other-load-differs` | ASK (the differing load throws) |

## Measured

check_one on typescript-go#4030~h1. Before: PASS-bounded (ReferenceError). After: WITNESS, input 0. The parent ends at
line 1026 (lean's fault on `model.structures.push`). The candidate throws a TypeError at line 818, `regOptType.kind` on
the element past the end, two lines below the edit at 816. The hour numbers are in `/root/lanes/hs-other/final.md`.
