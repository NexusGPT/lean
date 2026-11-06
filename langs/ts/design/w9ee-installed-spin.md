# w9ee: with the install linked, lean reads the project's types once and never charges them to a unit (2026-11-06)

Owner's rules, verbatim: "make sure you are not overfitting (NEVER)… structural fixes every time, with no regression";
"never do point fixes and always generalise the issues as much as possible so it can be extended to anything".

## What the install cost

The 75 on c575f41a13 with `--installed run` (`/root/da-bench/hour/s75-c575f41a13-da590b2b9ee9-1`) lost hits on the
three mutants of n8n#42038. Two units per side were killed by lane B's CPU bound (`killed at environment programs`,
`killed at races`), and then the whole side ran out of its CPU budget (`worker-timeout (cpu 2312 s of 2310)`). The
units it never reached were the side's WITNESS rows (`writeManifestEntry`, `writeWorkflowManifestEntry`).

The brief guessed the cause was the environment reading (`exec/environment.mjs`, the setup files resolving into
node_modules). One side, timed per phase on c575f41a13 (lane w9ee final.md, census), says it is not:

- the reading of the test configuration is memoised per process (0.0 s per sandbox);
- the setup files load nothing under node_modules (installed packages stay lean's handles), with or without the install.

The cost is lean's own reading of the project's types. One program of n8n's cli test file:

| | files | under node_modules | build | heap |
|---|---|---|---|---|
| without the install | 4716 | 0 | 4–7 s | 0.8–0.9 GB |
| with the install | 11441 | 6724 (46 MB of declarations) | 10–13 s | 1.9 GB |

One unit built that program 8 times in the main process: rungs, the float facts and the confirmed facts, each for
both sides. Lane B's worker built it 2 to 11 times more: the spec, and for a class unit its methods' and constructor's
specs. Nothing was cached. Four of the worker's builds only read statements: the races' `hiddenStateOf` and
`ctorText`, for both sides. In the worker they came on top of a heap that already held 5 GB, so it ran out of heap
or past its bound at `races`.

## The rule

1. **One parse per file, per process** (common.mjs `sharedParses`, read by every program `loadProgram` and pr.mjs
   build). The key is the project's tsconfig, the options that shape a parse (TypeScript's
   `sourceFileAffectingCompilerOptions`, as its document registry keys files) and the file's full text. The checker
   stays each program's own, so the types and their order are as before. The registry is bounded by a share of the
   heap. Past the bound it evicts only files none of the last 8 builds used, and otherwise keeps no new file. Evicting
   in least-recent order evicts each file just before the next build asks for it: the n8n program is 65 M characters
   against a 4 GB heap's 64 M, and only 502 of 70155 file reads were shared. Break: `w9ee-shared-parse`.
2. **A reading of statements is a parse, not a program** (common.mjs `parseFile`: exec/program.mjs `hiddenStateOf`,
   exec/programs.mjs method and constructor texts). Break: `w9ee-syntax-read`.
3. **Lean's reading of the types is not the unit's CPU** (exec/run.mjs `runPair`). The worker reports the main
   thread's CPU spent building type programs in its breadcrumb. The allowance grows by it, as it grows by a call's own
   bound. The record names it (`readings`, `certificate.timing.readingsB`, and lane A's `certificate.timing.readings`:
   programs, files, parses, CPU), and the races name the type programs they built (`typePrograms`). Break:
   `w9ee-reading-bound`.
4. **A workspace package resolves once, to its source** (common.mjs `workspaceResolution`, `resolveFrom`'s
   `workspaceEntry`). This already held before this lane. The guard is break `w9ee-workspace-source`.

No rule reads a file, package or unit name. Each reads the shape of lean's own work: the same file parsed again, a
reading that needs no types, CPU spent on lean's reading rather than on the unit.

## Checks

`tests/w9ee-installed-spin.mjs` runs on pair `w9ee_installed_types`. The pair is a vitest package whose setup file
imports an installed package with a spinning, world-reading load, whose declarations the test writes (2 MB and 9 MB),
plus a workspace package present as its source and as two built copies. Five rows:

- the wall with the install stays within 2x of the wall without it, and the worker parses each file once;
- `--unit-seconds 2` with 9 MB of declarations: PASS-bounded, as without the install;
- `label`'s races build no type program;
- the second unit of one process parses no file;
- the workspace package resolves to its source.

All five are green on this head and red under their breaks; four are red on c575f41a13 (the guard was green there).
The suites are in final.md.
