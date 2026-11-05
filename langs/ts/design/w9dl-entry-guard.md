# w9dl: a run-as-main guard is false under the repository's test runner (2026-11-05)

Owner's words, verbatim, that bind this lane: "make sure you are not overfitting (NEVER) your solutions please. Find
actual structural fixes every time, with no regression of course."; "never do point fixes and always generalise the
issues as much as possible so it can be extended to anything. The benchmarks are only a yard stick to know how far you
are."; "All of the landed in lean should have actual measured impact, without that I do not care about it."

## The gap

A module may be a library (exported functions its tests import) and a program (run as the process's entry) at once:
it ends with `if (require.main === module) main();`, `if (import.meta.main) ...`, or compares `process.argv[1]` with
its own path (`fileURLToPath(import.meta.url) === realpathSync(process.argv[1])`). Under the repository's runner the
runner is the process's entry: the guard is false and `main()` never runs. Lean's sandbox models `process` as the
world's, so the guard asked the world at load: on the candidate-only path every unit of n8n's
`scripts/telemetry/sink.mjs` (n8n#41990, hard set) was refused ("a top-level statement of a file the call reaches runs
at load, and loading asked the world (sink.mjs:263; loading: get module:process.argv)"); on the pair path the load
failed (`realpathSync('/app/main.js')`, lean's modelled argv, ENOENT) and every mutant was ASK.

## The rule (`exec/entry-guard.mjs`)

When the unit's environment states a runner (lane w9cy's reading, `exec/environment.mjs environmentOf`, `runner` not
null), every expression of a loaded module that compares the process's entry with the module's own identity is its
value under the runner: `false` for an equality, `true` for an inequality. With no runner stated nothing changes (the
program may really be the entry). The shapes are a closed syntactic list, in one place (`shapeOf`):

| shape | form | the entry | the module's identity |
|---|---|---|---|
| require-main | `require.main === module`, `module == require.main` | `require.main` | `module` |
| module-parent | `!module.parent` | (a required module has a parent) | |
| import-meta | `import.meta.main` | Deno, Bun: true for the entry alone | |
| argv-self | `a === b` | `process.argv[1]` through calls, member reads, templates | `import.meta.url`, `.filename`, `.path`, `__filename`, `module.filename`, a literal naming the file's own base name |
| argv-self-call | `a.endsWith(b)`, `.includes`, `.startsWith` | as argv-self | as argv-self |
| argv-flag | `process.argv.includes('<literal>')`, the whole condition of a top-level `if` | the program's own flag | |

A shape is never a repository's name: `process.argv[1].endsWith('other.mjs')` is no shape, `'sink.mjs'` in sink.mjs
is (the file's own base name, read off the path being loaded). A `&&` chain of a false shape and reads of the same
roots alone (`process.argv[1] && ...`, `typeof require !== 'undefined' && ...`) is rewritten whole, so the load reads
nothing of argv; joined to anything else only the shape is rewritten and the operators evaluate the rest as the runner
would. Every occurrence is rewritten, not only a top-level `if`'s condition: the comparison is false under the runner
wherever it is evaluated (`const isMain = ...; if (isMain) ...`, a helper `isEntry()`); argv-flag alone is limited to
a top-level `if`, a flag test inside a function being that function's behaviour.

## Where (the smallest edit each)

The rewrite is in the source text before the loader compiles it, each character of the expression replaced by its
value and spaces, every line break kept: every position and line of the file stands, so the probes' tables
(`search.mjs branchMarks`), the statement marks and the lines of every record are those of the file as written.

- `exec/new-unit.mjs loadCandidate` (moduleFor): the read source goes through `asRunnerReads(src, abs, activeReading,
  did)`; a compile-cache hit notes the file's guards (`noteGuards`); `runNew` writes the guards of every load of the run
  on `new:environment` (the last load's environment alone would miss a guard when the test file is the last load).
- `exec/run.mjs loadInner` (the pair path, under `loadDefining`): the read source goes through `asRunnerReads` before
  the `import.meta` replacement.
- `exec/environment.mjs environmentRow` / `environmentRows`: `entryGuards: [{ file, line, text, shape }]`, the
  repository's files only (lean's own texts, a mutant or a proposed test in `virtualFiles`, are rewritten and not named).

LEAN_BREAK=w9dl-entry-guard: no rewrite, as before (`tests/break.mjs`).

## Checks

`tests/w9dl-entry-guard.mjs` (and `--break`, every row red): pair `entry_guard_vitest` (sink.ts with n8n's guard,
entry.ts with `import.meta.main`, own-name.ts with the own-name literal and `import.meta.filename`): each unit NEW,
its proposed test written and passing, `new:environment` naming the guard; under the break every case is refused on
`loading: get module:process.argv` and no test is written. Pair `entry_guard_jest` (the pair path, CommonJS, three
guards): parseList WITNESS, the row naming the guards on both sides, no `argv` event in the witness record; under the
break the load reads argv on both sides and no row names a guard. The shape rows: each shape and a near miss, the
rewrite keeping positions and lines, no rewrite with no runner.

## What it leaves

- A `.mjs` unit on the candidate-only path: the writer imports `./sink` (new-test.mjs placeOf drops `.mjs`), which
  vitest resolves (vite's `resolve.extensions`) and lean's loader does not, so the proposed test does not load. Not this
  lane's (new-test.mjs); the pair uses `.ts` files, and n8n's sink.mjs meets it (result file).
- `import.meta.dirname` / `import.meta.filename` on the pair path read `({})` (run.mjs loadInner's CommonJS reading of
  `import.meta`): typescript-go#4642's generateSync.ts fails its load at `join(import.meta.dirname!, "..")`, before its
  guard (result file).
- A CommonJS unit on the candidate-only path does not load (`module is not defined`), guard or none.
