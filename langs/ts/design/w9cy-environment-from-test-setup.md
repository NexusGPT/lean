# w9cy: lean's sandbox is built from the repository's own test setup, not from rules (2026-11-04)

Owner's words, verbatim, that bind this lane: "structural fixes every time, with no regression"; "NEVER solve for
overfitted point issues and only general problems without regression"; "never do point fixes and always generalise the
issues as much as possible so it can be extended to anything"; and, of the queue of one-symptom rules this week (var,
module map, platform globals, statement lines, cold load, early exit): "you're again overfitting the fixes".

## The recurrence

lean runs a unit in a hand-built sandbox (`exec/run.mjs sandbox`, the loader `loadInner`, the fakes under `exec/fakes/`).
Every way that sandbox differs from the environment the repository's own tests run in became a rule of its own:
installed packages (w9bz), the module map and bootstrap file (w9cp, `exec/repo-map.mjs`), the browser globals (w9co,
`exec/fakes/web/platform.mjs`), the compiler options (w9cr), load-time world values (w9cq), the world model by kind
(w9cs, `exec/world.mjs`). Each closes one refusal and leaves the next behind it. The census (`lane/w9cy-environment-from-
test-setup-result.md`, section 1) counts what those refusals are, over the dev corpus and the easy and hard sets: a free
name at load that is the runner's own API (`describe`, `vi`, `beforeAll` under vitest's `globals: true` or jest), a
browser name that Node also holds and the sandbox leaves absent, a global a setup file sets, a package specifier that is
an alias of the test configuration (vitest `resolve.alias`, jest `moduleNameMapper`), beside the kinds other lanes own.

The repository already states its environment, in one place a test runner reads: its test configuration. The checker's
`harness/test_detect.py` finds the runner and its config per package (`RUNNERS`, `_runner_at`, `_runs`,
`related_command`); `exec/environment.mjs packageOf` is the same rule inside lean.

## The mechanism: one reading per package (`exec/environment.mjs`)

`environmentOf(file)` reads, off the repository's files and nothing else:

| field | read from |
|---|---|
| `runner`, `config` | the nearest package.json declaring a runner (its `test` script calls it, a dependency names it, its config file is beside it); a package that only names the runner as a dependency gives way to the nearest ancestor that runs it; the script's `--config x` names the config, else the runner's own default names (`vitest.config.*`, `vitest.workspace.*`, `vite.config.*`, `jest.config.*`, the `jest` key of package.json, `.mocharc.*`); a `node <file>` wrapper that names the runner is recorded as the wrapper (react's `scripts/jest/jest-cli.js`) |
| `kind`, `kindFrom` | vitest `test.environment`, jest `testEnvironment` (a path to a custom environment file is read for the base it imports: jest-environment-jsdom is jsdom), the file's own docblock (`@vitest-environment`, `@jest-environment`), else the runner's default (node) |
| `setup` | vitest `test.setupFiles`, jest `setupFiles` + `setupFilesAfterEnv` (in that order, `<rootDir>` resolved), mocha `require`; each file's path, and the names it defines on the global object (`setupDefines`: `globalThis.X =`, `Object.defineProperty(globalThis, 'X')`, `Object.assign(globalThis, {...})`, `vi.stubGlobal('X')`) |
| `globals.runner` | the runner's own API names when the config declares them as globals (vitest `globals: true`; jest unless `injectGlobals: false`; mocha always; node:test never) |
| `globals.declared` | jest `globals: { name: value }`, vite `define: { name: JSON }` |
| `aliases` | vitest `resolve.alias` and `test.alias` (an object, or `[{ find, replacement }]` with a string or regex `find`), jest `moduleNameMapper` (regex keys, `$1` groups, `<rootDir>`) |
| `maps` | the repository's maps the loader already follows (w9cp): tsconfig `paths`, package `imports`, workspace packages, counted |
| `packages` | the package's declared dependencies, and how many are present under a `node_modules` on the way to the root (the checkout's own install, or the one the checker made) |
| `env` | vitest `test.env`, and the variables the test script sets before the runner (`TZ=UTC vitest`) |
| `unread` | every value the reading could not take from the text |

A config file is code; it is read, never run: `Evaluator` is a static evaluation of its text that follows literals,
object spreads, module constants, `defineConfig(x)`, `defineConfig(() => x)` and a block body's `return`,
`mergeConfig(a, b)` (vite's merge: arrays concatenated, objects deep-merged), `Object.assign`, `__dirname`,
`import.meta.dirname`, `path.resolve/join`, `fileURLToPath(new URL(x, import.meta.url))`, `require.resolve`,
`JSON.stringify`, `process.env.X ? a : b` (unread: neither branch guessed), and a relative import or require of another
config file of the repository (`vitest.config.base.ts`, `jest.base.js`), up to 12 files. A package's function
(`createVitestConfigWithDecorators(...)`, a plugin), an environment variable, a function value (a custom resolver) is
`{ $unread }`; the reading lists them, so a row never guesses: n8n's cli reads as `vitest's default (a part of the
config is a call lean does not read)`. A vitest workspace or `projects` list is followed to the project whose folder
holds the package (`projectFor`, globs entered only along the file's own path).

Nothing names a repository, a package or a global. The one table is the runners' own API (`RUNNER_GLOBALS`), read only
when a config declares the runner's globals: the runner's documented names, as `RUNNERS` is the runners' list.

## How the sandbox uses it

1. **The kind decides the host globals** (`environmentGlobals`, `run.mjs sandbox installEnvironment`,
   LEAN_BREAK=w9cy-environment-kind). Under jsdom or happy-dom every host object lib.dom.d.ts declares (`domNames`) is
   present on every input: the sandbox's own models stay the sandbox's (console, fetch, crypto, Event, URL), lane w9co's
   platform set answers the browser objects it models (document, location, HTMLElement: typed by lib.dom), and the
   names neither holds (navigator, which Node holds and the sandbox does not hand on) are the environment's fakes
   `global:<name>`, read on demand and recorded (`globalsRead`). The runner's globals are present the same way; a
   declared value is set as it is. Under node, and with no configuration, the sandbox's defaults as they are on the
   shared head (w9co's set answers the browser names as the world's). The kind is a fact of the row either way
   (`kindFrom` says which file stated it). The reading does not make a node-kind package's browser names absent: a
   source file's environment is the environment of the test file that imports it, which may state jsdom in its own
   docblock, and nothing in the census measures a gain from the absence.
2. **The setup files are loaded first** (`setupFiles`, LEAN_BREAK=w9cy-environment-setup): in the sandbox, in the
   config's order, before the unit's module, as the runner loads them; a setup file's globals land on the sandbox's
   global object, its requests are the world's (a `vi.mock` is a recorded call of a package fake), and one that fails
   is recorded on the row, never the unit's failure. The new-unit path (`new-unit.mjs loadCandidate`) loads them
   through the same sandbox loader before its module graph links.
3. **The aliases are the loader's resolution** (`aliasTarget`, `repo-map.mjs repositoryModule`,
   LEAN_BREAK=w9cy-environment-alias): a bare specifier the test configuration maps to a file of the repository is
   loaded as a relative import is (vite's rule: the specifier equals the key or starts with `key/`; a regex key
   replaces its groups), before tsconfig `paths` and the package `imports` map, as the runner resolves it. A target
   under node_modules is a package (the environment's, as before); an asset target is an asset; a target the checkout
   lacks is recorded with its reason (cline's `@shared/proto/cline/models`, a generated file).
4. **The record** (`environmentRow`, LEAN_BREAK=w9cy-environment-record): every pair row carries `bound.environment`
   and every NEW row a `new:environment` record (and `bound.environment`): the runner, its config, the kind and where
   it came from, the setup files with what each defines and whether it loaded, the globals (runner count, declared
   names, host objects of the kind), the aliases and maps counted, the packages declared, present and absent, the
   env names, what was unread, and what the run took from it (`aliased`, `globalsRead`). The census after any change
   is read from the records.

What stays faked: the network, the clock, randomness, the file system outside the checkout, the process's identity:
the world model's kinds (w9cs). A package the reading says is absent is the world's (w9cs `lacking`); one it says is
present is counted on the row, and loading it is lane w9bz's row, which reads `packages.present` when it lands.

## What this lane does not do

- It runs no config file and no plugin: a value that needs the runner's own code is `unread` on the row.
- It reads no framework convention outside the config (SvelteKit's `$lib` is the kit plugin's, unread; the row says so).
- It changes no verdict rule: a row answers what the environment holds; the differential compares as before, both
  sides under the same reading, the same setup files, the same seeded fakes.

## Pairs, breaks, checks

Pairs `env_jsdom_document` (jsdom + globals: a load-time read of navigator and a beforeEach call load; heading WITNESS,
ASK under the kind break), `env_setup_global` (a setup file's `__MODE__`, `__STEP__`: scaled WITNESS, PASS-bounded
under the setup break: the change hidden), `env_config_alias` (vitest `resolve.alias`: level PASS-bounded, a false
WITNESS under the alias break), `env_no_config` (no runner: the shared head's rows, the row says runner null),
`env_jest_mapper` (jest: testEnvironment, moduleNameMapper, setupFilesAfterEnv, globals). Breaks in tests/break.mjs:
`w9cy-environment-kind`, `w9cy-environment-setup`, `w9cy-environment-alias`, `w9cy-environment-record`.
`tests/w9cy-environment.mjs` runs each pair's rows and the reading's own checks (a merged vitest config with a factory
and a relative base, a jest config through `Object.assign` and `require.resolve`, a custom environment file, a
docblock, `setupDefines`); `--break` runs each with its mechanism off and must be red. Census: `design/w9cy-census.mjs`
over the skeletons `scripts/skeleton.py` writes (the result file, section 1).
