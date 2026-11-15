# meta-env-runner: import.meta.env under vitest is the runner's object

**What was missing.** `import.meta.env` is a bundler's: vite writes it into the build. The new-unit loader made every
read of it a load failure, `ASK(build-injected env)` (or, read inside a call, a throw on every drawn input). Under vitest
it exists at test time: vitest gives a module `import.meta.env` backed by `process.env` (into which it loads the test
mode's .env files) with the five keys vite states (MODE 'test', DEV true, PROD false, SSR outside a browser
environment, BASE_URL '/').

**Count** (rs-a-full + rs-b-full): 2 files whose only open piece reads it (Checkmate#3723 statusPageUrl.ts under
proof/loader, Checkmate#3980 settings.ts reads `import.meta.glob`, not this rule) and 1 more beside proof/new-code
(Checkmate#3715). Small: built because the rule is the runner's and every vite-tested repository meets it.

**Rule.** exec/new-unit.mjs `metaEnvOf(reading, global)`: when the environment's runner is vitest, `import.meta.env` is a
proxy whose five fixed keys are vite's and whose every other key is the sandbox's `process.env` read (the world's
answer, which a test stubs by its value, as for `process.env`). Any other runner, or none: build-injected, as before.

**Limits.** `import.meta.glob` (vite's file import) is not modelled. The .env files' own values are not read: a key is
the world's answer, so a unit's branch on it is searched like any environment variable.

**Switch.** `LEAN_BREAK=meta-env-runner`. Test `node tests/meta-env-runner.mjs` (pair `tests/pairs/meta_env_runner`:
web/ a vitest project, apiBase runs with 0 faults; plain/ no runner, every input throws) 2 pass; `--break` 1 red.
Pair new_unit (its `build-env.ts` row, no runner: still ASK; 5 pre-existing reds) unchanged.

**By hand** (pr.mjs `--units` on a checkout of the head; before = `LEAN_BREAK=meta-env-runner`): Checkmate#3723
`client/src/Utils/statusPageUrl.ts` getStatusPagePreviewUrl: ASK(build-injected env), failed:loader -> NEW, 30 inputs;
all 30 then reach `window` (the client's vite config sets its test environment through a call lean does not read, so the
kind is node): the file moves from proof/loader to the new-code world reach, it does not flip by this rule alone.
