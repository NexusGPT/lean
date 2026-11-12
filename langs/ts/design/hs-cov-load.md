# A changed file whose module does not load (lane hs-cov-load)

## Census

The 13 files of the lead's 38 pull requests (`/root/runs/lead-loop38-6c48b2ac8a-w9g46`) whose reason is the load
(proof/loader, proof/load-failed, proof/import-missing), reproduced on cfc6c0a675; the table and the commands are in
`/root/lanes/hs-cov-load/final.md`. Lanes w9ea (design/w9ea-loader-failures.md) and hs-load-rest (rule J) closed most of
the React ones (JSX places, duplicate declarations, `as component(...)`). The Flow places below were left; the rest stop
in the new-unit loader (new-unit.mjs, not this lane's) and are named in final.md.

## Rules F1-F3: the Flow reading leaves no place an engine rejects (exec/flow-syntax.mjs)

Both loaders (run.mjs `loadInner`, new-unit.mjs `moduleFor`) read a JavaScript file through `flowStripped`, then
TypeScript's emit, then V8. Three places of Flow's code made a text TypeScript's emit hands V8 unparsed:

1. **F1, JSX text `>` / `}`.** TypeScript complains at a `>` or a `}` in JSX text (codes 1381, 1382: "Did you mean
   `{'>'}`"), a character Babel 7's JSX and Flow's parser read as text; TypeScript's own parse goes on and emits it as the
   child's text. The reading took the complaint as the first failure, found no Flow form there and gave the text up
   whole: every Flow place after it stayed (react-devtools' EditorPane.js and GeneralSettings.js: `as component()` after
   "Extension -> Link Handling"). The complaint is no failure of the reading. LEAN_BREAK=hs-flow-jsx-text.
2. **F2, a return type where the language has none.** A set accessor's (`set x(v: T): void`, Flow's own form) or a
   constructor's: TypeScript's parser takes it to report it, and its emit keeps it as written (`set x(v): void {`). The
   text parsed whole, so it was never changed (react-devtools' store.js, ProfilerStore.js: every module that imports the
   store failed `Unexpected token ':'`). Blanked from the parameter list's `)` to the type's end. LEAN_BREAK=hs-flow-accessor-type.
3. **F3, a cast after a value word or a cast.** `asCastAt` took `as` only after an identifier, a literal or a closing
   bracket; `undefined`, `null`, `this` are keywords to the scanner, and a cast of a cast follows a type whose last token
   may be a keyword (`undefined as any as (Error, Array<CallSite>) => string`, React's shared/DefaultPrepareStackTrace.js).
   LEAN_BREAK=hs-flow-cast-chain.

**Proof obligation.** None of a verdict's: each is the Flow reading's (blanking a type keeps every token of code and
every position). Checked against Flow's own parser (hermes-parser, measurement only): of React's 1810 `.js` files (the
head of react#36944) lean's reading changes 316, and none has a character outside a type of Flow's tree blanked
(`measure/scripts/oracle.mjs`). The emit V8 rejects: 5 files (ESM, new-unit's emit) and 4 (CommonJS, lane B's) before,
0 and 0 after (`measure/scripts/sweep.mjs`). Pair `flow_reading_gaps` (WITNESS; each break: `load failed`, ASK).
