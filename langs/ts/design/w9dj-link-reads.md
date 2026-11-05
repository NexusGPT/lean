# w9dj: the linker's reads and the environment's requests are no request of the program

Lead's hand fix on w9cs3 (2fd793fd28), 2026-11-05.

## The class

Loading a candidate asks lean's world two kinds of things the program never asked:

1. **The linker's reads.** The loader (`new-unit.mjs` link/fake) makes one synthetic module per importer of a faked
   module, and each reads its exports once at link (`get module:<package>.<name>`). A binding two files import is read
   twice. `loadReads` and `loadAskedSpecs` told the linker's reads from the program's by position: the first read of a
   path was the linker's, a second was "loading asked the world". So every unit of a file whose import graph binds one
   package name from two files, and which reaches a `let`, a class or a top-level statement, was refused: "a module
   binding the call reads was set at load, and loading asked the world (…; loading: get module:node:crypto.randomUUID)".
   Measured on s75-cc324c1c28: 135 `loading: get module:node:crypto.randomUUID` entries, all cline#13857 (every NEW
   unit of cloud-sessions.ts refused on it, m1 and m2 the easy misses); on hard-all-f2ddb887d4 the same shape under
   `@cline/shared.trim` (36), `@n8n/errors.NotFoundError` (29), `node:crypto.randomUUID` (15), `@n8n/utils/is-record.isRecord`
   (10), `@n8n/i18n.useI18n` (10), `dotenv.config` (10) [observed: the entries; which of them refused a case is measured
   on the next run].
2. **The environment's requests.** The sandbox installs the repository's test environment before the unit's module
   (w9cy, `run.mjs installEnvironment`): the setup files the runner loads before every test file run there, and their
   requests (a package called, a hook registered, the setup's own link reads) landed on the module's load trace and on a
   script's run. w9cs3 read a script's trace past them by matching the setup's requests as a prefix, re-loading the
   setup alone to learn them: exact, so a setup that reads the clock or a counter never matched. The load readers did
   not read past them at all, so a unit of a package with such a setup was refused as above
   (`loading: get module:store-kit.resetStore`: the setup's link read).

## The mechanism

- `fake.mjs record`: a trace entry made while `env.linking` is set carries `link: true`. `new-unit.mjs fake()` sets it
  around the synthetic module's export reads. A linker's read is marked wherever it comes from, one per importer.
- `new-unit.mjs loadCandidate`: `environmentMark` is the trace length after the environment's install; the module's
  `loadTrace` and `modelled` start there; `environmentEntries` carries the mark for a script's run (`scriptCases`) and
  the writer's mutant loop (`new-test.mjs killsOf`), which read their traces past it. `runner` carries the globals the
  test configuration declares for the runner.
- `loadReads` / `loadAskedSpecs` skip a marked read and the runner's own surface (`new-tests.mjs ofRunner`: the
  runner's modules, its declared globals). `ofRunner` moved from new-test.mjs to new-tests.mjs so the loader's readers
  and the writer share one definition. `runnerSurfaceOf` no longer loads the setup; `pastRunner` filters the runner's
  surface only.

## Breaks

- `w9dj-link-reads`: the loader marks no read; the readers tell the linker's reads by position, as before.
- `w9dj-environment-trace`: the environment's entries stay on the module's load trace and a script's run, as before.

## Checks

- pairs `new_unit_test_link_reads` (labels.ts labelFor: two importers of `randomUUID`; red on the parent with
  cline#13857's exact reason, green on the branch, red under w9dj-link-reads) and `new_unit_test_setup_unit`
  (format.ts pad: a vitest setup calling a package and registering a hook; red on the parent, green, red under
  w9dj-environment-trace); `tests/new-unit-test.mjs` carries both as checks.
- w9cs3's pairs `new_unit_test_runner_surface` and `new_unit_test_world_stubs` stay green (the setup prefix is cut
  at the sandbox's mark instead of matched).
