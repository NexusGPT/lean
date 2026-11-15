# typed-flow-texts: the typed reading reads a changed Flow file as it reads every other file

**What was missing.** Every file a typed-reading program reads from disk goes through `ts.sys.readFile`, which common.mjs
hooks to `flowStripped` (the Flow forms TypeScript cannot parse blanked, lane w9ea). The changed files' two sides are
not read from disk: pr.mjs hands their texts to typed.mjs, whose `sideProgram` parses a handed text as it is. So the
changed Flow file was the one file of the program read raw: `export opaque type T = U` is not TypeScript, and parsed
as JavaScript it emits code, while the head's `export type T = U` is an erased alias. A Flow-only change was ASK
"the emitted JavaScript differs".

**Count** (rs-a-full + rs-b-full, files whose only open piece is `proof/unlisted`: 37): 5 react Flow `(types)` rows
"the emitted JavaScript differs" (react#36552, #36553, #36555 `ReactFlightClientConfig.markup.js`: `opaque type` made
plain; #35944 `createReactNoop.js`). By hand #36552 and #35944 flip.

**Rule.** pr.mjs `flowTexts`: each change handed to the typed reading has its parent, head and own texts passed
through common.mjs `sourceText`, the reading the host gives every other file. `flowStripped` blanks only what
TypeScript cannot parse and keeps every offset, so a text TypeScript parses whole is handed unchanged, and the units'
texts (typed.mjs `unitTexts` slices by node offsets) keep their places. A component's sides (its emitted module) are
not touched.

**Limits.** A Flow form the stripper does not explain leaves the text raw, as before (its reading is `stuck`).

**Switch.** `LEAN_BREAK=typed-flow-texts`. Test `node tests/typed-flow-texts.mjs` (pair `tests/pairs/typed_flow_texts`:
an opaque type made plain = PASS-typed; control `count.js` changes code too, `inc` not PASS-typed) 2 pass, `--break` 1 red.
hs-load-rest (flow_as_cast), hs-edits-outside (edits_flow_declare), w1f-module-units, typed-share, w9cl-untyped-js,
hs-components green.

**By hand** (pr.mjs `--units` on a commits-only repository; before = `LEAN_BREAK=typed-flow-texts`):
- react#36552 `packages/react-client/src/forks/ReactFlightClientConfig.markup.js (types)` ASK -> PASS-typed
- react#35944 `packages/react-noop-renderer/src/createReactNoop.js (types)` ASK -> PASS-typed
- react#35944 `packages/react-noop-renderer/src/ReactNoopServer.js (types)` PASS-typed -> PASS-typed (control)
