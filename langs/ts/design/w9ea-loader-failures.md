# w9ea: a file lean cannot load or parse stops the unit before any reading (2026-11-06)

Owner's rules, verbatim: "make sure you are not overfitting (NEVER)… structural fixes every time, with no regression";
"never do point fixes and always generalise the issues as much as possible so it can be extended to anything".

## The census (short)

Every load or parse failure text in the lean records of the hard run (`hard-all-cc324c1c28-dac7578e2a57-1`) and the easy
run (`s75-cc4e509af0-da644e6be3ab-1`), re-run on the shared head 27bf5b3451 with check.mjs:

| failure | units | cause |
|---|---|---|
| `Unexpected token ':'` / `','`, `Missing initializer in const declaration` (module preparation, parent load) | 17 | a `.js` file with Flow annotations TypeScript's parser rejects |
| `statement markers changed the function count` (parent load) | 3 | the same Flow file (1); a `.js` test file with JSX read as `.ts` (2) |
| `the test file did not load: test module: …/__tests__/…` | 4 (7 sides) | a PR test's helper under `__tests__/` refused as a test module |
| `Cannot use import statement outside a module` (`.mts` parent) | 1 | closed on the head by w9di (`esm_extension_emit`); now `process.exit` at load (a file read) |

## The rules

1. **Flow annotations** (exec/flow-syntax.mjs). Where TypeScript's parser fails on a JavaScript file, the place is read
   with Flow's grammar of a type (a reader on TypeScript's own scanner) and that type's text is replaced by spaces, its
   line breaks kept. Every statement, function and line keeps its position, so the reach probes and the witness lines
   (design/w9i-reach.md) read the file as written. The forms: a Flow statement (`type`, `opaque type`, `declare …`,
   `interface`, `import type|typeof`, `export type`), an annotation slot TypeScript recognised whose Flow extent runs
   past the failure, a cast `(e: T)` (its colon directly inside a parenthesis with no ternary pending at that level, T
   ending at the close), type arguments of a call (`new Map<K, V>()`), a class member's variance. A text TypeScript
   reads whole is never changed; one the reading cannot make whole is returned as it was. The loaders (run.mjs
   `loadInner`, new-unit.mjs `moduleFor`) and every program (common.mjs wraps `ts.sys.readFile`) read the same text.
2. **A script that holds JSX** is read as `.tsx` by the sandbox (run.mjs `loadInner`), never as `.ts`.
3. **A test's helper module.** Under a test file's load only a file named as a test file (`.test.`/`.spec.`) is refused;
   a module under a test folder that no runner collects is loaded as any module the test imports. A unit's own reach
   keeps refusing every module of a test folder.
4. **Module format by extension and manifest** (new-unit.mjs `moduleFormat`, the writer's loader). `.mjs`/`.mts` ES
   module, `.cjs`/`.cts` CommonJS, any other by the nearest package.json `type`. A CommonJS file whose code uses the
   wrapper (`require`, `require.resolve`, `module.exports`, `exports.x`) runs TypeScript's CommonJS emit inside an ES
   module (`commonJsFacade`): each literal `require` linked as an import, `module.exports` the default export and each
   name it assigns a named export (`exportKind` reads the same names), `require.resolve` answered by lean's resolution
   (a package the checkout lacks: `MODULE_NOT_FOUND`, as Node answers here). A file written as an ES module is emitted as
   one whatever its extension, as the runners emit it. A `require` in a `type: module` package stays refused.
5. **The runner's resolution.** A relative specifier neither TypeScript's resolution nor Node's finds resolves by the
   runners' extension list (`./unit` → `unit.mts`, `unit.cts`, an index file), on disk or virtual.

## The checks

Pairs `flow_annotations` (break `w9ea-flow`, `w9ea-js-jsx`), `new_unit_test_helper_module` (`w9ea-test-helper`),
`new_unit_module_format` (`w9ea-commonjs`, `w9ea-runner-resolution`): each red on 27bf5b3451, green, red under its
break. The Flow reading was checked against a Flow parser (hermes-parser, measurement only, not a dependency) over
React's 1864 `.js` files: of 458 TypeScript cannot parse, 455 are made whole and none has a code token blanked. Over
435 non-Flow JavaScript files of n8n and typescript-go, none is changed.

## Overlap

Lane w9dq (int6) resolves a virtual sibling in `resolveModule` before TypeScript's resolution; `runnerResolved` here
runs after both resolutions fail and reads virtual files too. On a merge both stay; w9dq's check answers first.
