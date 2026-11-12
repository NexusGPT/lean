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

## Rule M: `import.meta` holds the file's path and folder, as Node gives a file module

Node (20.11 on), vitest and jest's ESM mode give a file module `import.meta.filename` and `import.meta.dirname`. Lane B's
loader (run.mjs `metaMarks`, the lead's design/hs-meta-node.md) turned `import.meta.url` into the file's URL and every
other member into an empty object's (undefined); the new-unit loader (new-unit.mjs `initializeImportMeta`) set `url`
only. A module that builds a path from them at load (`dirname(import.meta.filename)`, immich's server/src/constants.ts,
imported by most of the server) threw `The "path" argument must be of type string. Received undefined`, and every unit
of a file that imports it stopped at the load (immich#32620 database.ts, immich#32523 person.repository.ts on the 447).
Both loaders now give the two members (lane B: string literals of the side's own name, `nameOf`, as `url` is; the bare
object `import.meta` carries `url`, `filename`, `dirname`). LEAN_BREAK=hs-meta-paths.

**Proof obligation.** None of a verdict's: the values are the ones the runtime gives the module. Where lean's world stood
in, the verdict was lean's: pair `meta_paths` (lane B) is PASS-bounded, and under the break a false WITNESS (the parent
throws on undefined where the candidate does not); pair `meta_paths_new_unit` is NEW, and under the break `ASK(fake
answering at module evaluation): The "path" argument ...`, immich's stop.

## Rule F4: type arguments of a call in a Flow file

`createContext<T>(v)`, `new Promise<T>(f)`, `useRef<T | null>(null)`: TypeScript's parser reads no type arguments in a
JavaScript file and takes `(createContext < T) > (v)`, two comparisons, with no diagnostic, so the reading (which acts
only where the parse fails) never met them. Lane B emits a script under a `.ts` name and read the call; the new-unit
loader emits under the file's own name and evaluated `false` where the program has a call: every React devtools context
(`X.displayName = 'X'` on that `false`: `Cannot create property 'displayName' on boolean 'false'`) stopped the load of
every new unit importing one (react#36944 ProfilerSearchInput.js, after F1-F3 let its graph parse). The two loaders
now read one text. A file is Flow's when its leading comment says `@flow`/`@noflow`, or the reading found Flow syntax in
it; a `<` written against the callee (a name, a member, `new C`) whose group reads as Flow types up to a `>` before `(`
is blanked with its group, and the text must still parse whole. LEAN_BREAK=hs-flow-call-type-args.

**Measured.** React's 1810 `.js` files: Flow's parser (hermes) finds 283 type argument lists of calls; lean's text kept
129 of them in 70 files before, 0 after (`measure/scripts/typeargs.mjs`); the oracle: 335 files changed, 0 with a code
character blanked. Pair `flow_call_type_args` (new unit NEW; under the break `ASK(module evaluation): Cannot create
property 'label' on boolean 'false'`).

## Rule G: a module in a path the repository's .gitignore excludes is a build step's output

A tsconfig alias or a relative import to a file the checkout does not hold was, for the new-unit loader, a missing file
of the program (world.mjs lackingKind `missing`: REFUSE, a local linkage) unless its name said `generated`, `dist` or
`build`. cline's `@shared/proto/*` (`apps/vscode/src/shared/proto/`, line 42 of its .gitignore, written by the proto
build) stopped every new unit of 17 files on the 447 and cline#15024's cline-session-factory.ts on the 38. The
repository's own .gitignore says which paths a build writes: `world.mjs ignoredOutput` reads them as git does (from the
root, a folder holding `.git` or the source snapshot's `.lean-snapshot`, down to the path's folder; anchored and
floating patterns, `**`, `!`, folder-only patterns, nothing re-included below an excluded folder). The snapshot
(ci/supervise.mjs materializeSources) now holds the `.gitignore` files and the marker; the new-unit resolver
(new-unit.mjs resolveModule, hs-newunit-world's file: the one hook) reads a source specifier whose looked-for files
(TypeScript's failedLookupLocations, outside node_modules) lie in an excluded path as `generated`, which the loader
answers as the world's, as any generated module. LEAN_BREAK=hs-ignored-output.

**Proof obligation.** None of a verdict's: the module is the world's as a generated module already was (lackingKind
`generated`); the rule only stops calling a build output a missing file. Checked against git: `measure/scripts/igcheck.mjs`
compares `ignoredOutput` with `git check-ignore --no-index` on every tracked file and ten build-written names in every
tracked folder: cline 10730 probes (3426 ignored), React 13300 (2624): 0 disagreements. Pair `ignored_output_module`
(NEW; under the break `Cannot find module './src/rpc/codes'`, REFUSE failed:loader).

## Rule S: a run on lean's source snapshot reads the whole snapshot

pr.mjs runs lane B on a snapshot of the head's sources (ci/supervise.mjs materializeSources), which has no `.git`; the
worker's permission model (run.mjs workerReads) allowed the side's tree, `treeOf`, which without `.git` is the side's
package. A module of another package of the repository (a relative import out of the package, cline's vitest stub
`../../../../sdk/packages/core/src/...`) was refused by the permission model (`ERR_ACCESS_DENIED` on the stat), the
new-unit resolver read the refusal as a missing file, and the unit was REFUSE failed:loader for a file the checkout
holds. A run on a checkout (check.mjs, the unit check) reads the whole checkout. The worker now reads the snapshot's
root (the `.lean-snapshot` marker, rule G) too. LEAN_BREAK=hs-snapshot-reads. Pair `snapshot_reads` (NEW; under the
break `Cannot find module '../shared/limits'`, REFUSE).

## Rule J: a JSON module's top-level keys are named exports

`import { version } from '../package.json'`: vite's JSON plugin, jest's and TypeScript's CommonJS interop give each
top-level key of a JSON object as a named export; the new-unit loader (new-unit.mjs moduleFor, hs-newunit-world's
file: the one hook) gave the default only and the link failed (`does not provide an export named 'version'`: 4 cline
files on the 447, and cline#15024 by hand once rule S let its graph read). LEAN_BREAK=hs-json-named. Pair
`json_named_import` (NEW; under the break the link failure).
