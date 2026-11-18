# m-world-test-root: vitest's `test.root`, read where a config sets it (lane m-world-restate, 2026-11-18)

## The stop, in terms any repository can have

A package keeps its vitest config in a sub-folder (`vitest --config test/vitest.config.mjs`) and sets the project root
from the config's own place: `test: { root: resolve(dirname(fileURLToPath(import.meta.url)), '..'), include:
['src/**/*.spec.ts'] }`. vitest selects `src/**/*.spec.ts` under the package. lean's selection reading
(environment.mjs vitestSelectionOf, design/test-placement.md) read only Vite's top-level `root`, and its config evaluator
held `path.resolve`, `path.join` and `fileURLToPath` but not `path.dirname`: it took the config's folder (`test/`) as the
root, found no selected test under it, and the writer refused every test of the package ("the package's vitest selection
(vitest.config.mjs) names no test at <unit>.lean.test.ts, and none of its selected test folders takes a lean test"). On
lane/batch17 bee51cc988 four units of one file stop so (run4, out/kinds-run4.txt).

## The rule

1. `test.root`, vitest's own project root option, is read over Vite's `root` (unread if lean cannot read its value, as
   `root` is).
2. The config evaluator reads `path.dirname` and `path.normalize` as it reads `path.resolve` and `path.join`: pure
   functions of the text they are handed.
LEAN_BREAK=m-world-test-root: both off.
3. The config's `import.meta.url` is the path as Node gives it (`pathToFileURL`: percent-encoded, a space `%20`, a `#`
   `%23`), and `fileURLToPath` reads a URL back decoded, as Node does. Before, the text was joined raw (`'file://' + abs`)
   and read back by the URL's raw pathname: a checkout under a folder whose name holds a `#` (the fast count's
   `ck/<owner>__<repo>#<pr>`) had its URL cut at the fragment, and a space came back as `%20`, so the root named a folder
   that does not exist. LEAN_BREAK=m-world-config-url.

What could tie it to one repository: nothing names a package, a folder or a file; the rule is vitest's documented option
and Node's path functions. A config that computes its root another way (a call lean does not hold) stays unread, as before,
and keeps the writer's place.

## Check

`node tests/m-world-test-root.mjs` (4 checks, a fixture package with its config in `test/`): red on bee51cc988 (2 of 4),
green after, red under `--break` and `--break-url`. The fixture's folder name holds a space.
