# w9di: the hard mutants lean answered ASK, and the parent it could not load

## The census (hard-all-f2ddb887d4-daa34681e63c-1, lean f2ddb887d4; 11 ids)

| class | ids | ASK reason |
| --- | --- | --- |
| loader: module format of the file's extension | typescript-go#4030~h1 | `parent: load failed: generate.mts: Cannot use import statement outside a module` |
| loader: wrapper names in a module loaded as ESM | n8n#41805~h2, n8n#42216~h3 | `ASK(CommonJS wrapper): __filename / __dirname is not defined` |
| loader: missing generated output | gemini-cli#26338~h1, ~h2 | `ASK(missing generated output): Cannot find module '../../generated/git-commit.js'` |
| loader: undeclared external package | typescript-go#4642~h3 | `ASK(undeclared external package): Cannot find module ...` |
| theorem scope | cline#13974~h1, typescript-go#4185~h3 | `candidate defines functions that the scope does not list`; `prelude block ... differs` |
| budgets | Checkmate#3979~h2, n8n#42024~h3 | `more than 50 timers fired`; `spin-bound ... 120 s` |
| harness receiver | n8n#42766~h1 | `Method Set.prototype.values called on incompatible receiver` |

No ASK reason is a lint refusal (lane w9cu3's constructs): 0 handed over.
The loader class is the largest (6). The re-run of the 11 ids on the shared head cc324c1c28 (lane w9cs's world loader
landed after f2ddb887d4) is in the lane's result file, `lane/w9di-asks-result.md`.

## The mechanism: a file's extension does not choose the sandbox's emit (exec/run.mjs loadInner)

The sandbox (exec/run.mjs `sandbox`) loads every module of the package as CommonJS: TypeScript's `transpileModule`
with `module: CommonJS`, the result run inside the wrapper `(exports, require, module, __filename, __dirname, ...)`.
TypeScript chooses the emitted format by the file's extension first: a `.mts` file is emitted as ESM and a `.cts`
file as CommonJS, whatever `module` says. A `.mts` file therefore reached the wrapper with its `import` statements,
and its load failed: `Cannot use import statement outside a module`, the unit ASK (`parent: load failed`).

The rule: every file of the TypeScript and script family is emitted in the loader's own format, so the emit is named
as a `.ts` file (`.js`, `.mjs`, `.cjs` already were; `.mts` and `.cts` now are). What the format meant at run time is
the loader's existing rules: `import.meta.url` is the file's URL, a declared `__filename`/`__dirname` (the ESM idiom
`const __filename = fileURLToPath(import.meta.url)`) takes the wrapper's names under other names.

Pair `esm_extension_emit` (parent.mts / candidate.mts, a loop bound `<` to `<=`): WITNESS.
`LEAN_BREAK=w9di-format-emit`: the file's own extension names the emit again, the parent's load fails, ASK.
